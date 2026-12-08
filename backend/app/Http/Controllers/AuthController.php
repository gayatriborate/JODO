<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\Community;
use App\Models\CommunityMember;
use App\Models\CommunityJoinHistory;
use App\Models\PrivacyConsent;
use App\Models\Profile;
use App\Models\Role;
use App\Models\User;
use App\Models\OtpChallenge;
use App\Models\SystemSetting;
use App\Support\AdminPermissions;
use App\Support\AdminScope;
use App\Support\NotificationDispatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Laravel\Sanctum\TransientToken;


class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $settings = \Illuminate\Support\Facades\Schema::hasTable('system_settings')
            ? SystemSetting::first()
            : null;
        if ($settings && ! $settings->allow_citizen_registration) {
            return response()->json(['message' => 'Citizen registration is currently disabled.'], 403);
        }

        $data = $request->validate([
            'fullName' => ['required', 'string', 'max:255'],
            'email' => [
    'required',
    'email',
    'max:255',
    Rule::unique('users', 'email')->whereNull('deleted_at'),
],

'mobile' => [
    'required',
    'string',
    'regex:/^\d{10}$/',
    Rule::unique('users', 'mobile')->whereNull('deleted_at'),
],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'state' => ['required', 'string', 'max:255'],
            'district' => ['required', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:255'],
            'profession' => ['nullable', 'string', 'max:255'],
            'age_range' => ['nullable', 'string', 'max:30'],
            'language' => ['nullable', 'string', 'max:30'],
            'community_id' => ['nullable', 'integer', Rule::exists('communities', 'id')->where('status', 'active')],
            'profile_photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'terms' => ['accepted'],
            'privacy' => ['accepted'],
        ]);

        $citizenRole = Role::where('slug', 'registered-citizen')->firstOrFail();

        $user = DB::transaction(function () use ($request, $data, $citizenRole) {
            $user = User::create([
                'name' => $data['fullName'],
                'email' => strtolower($data['email']),
                'mobile' => $data['mobile'],
                'password' => Hash::make($data['password']),
                'role_id' => $citizenRole->id,
                'account_status' => 'active',
            ]);

            $photoPath = null;
            if ($request->hasFile('profile_photo')) {
                $photoPath = $request->file('profile_photo')->store('profiles', 'public');
            }

            $state = \App\Models\State::where('name', $data['state'])->first();
            $district = $state
                ? \App\Models\District::where('state_id', $state->id)->where('name', $data['district'])->first()
                : null;

            Profile::create([
                'user_id' => $user->id,
                'city' => $data['city'],
                'state_id' => $state?->id,
                'district_id' => $district?->id,
                'profession' => $data['profession'] ?? null,
                'age_range' => $data['age_range'] ?? null,
                'preferred_language' => $data['language'] ?? null,
                'profile_photo' => $photoPath,
            ]);

            PrivacyConsent::create([
                'user_id' => $user->id,
                'consent_type' => 'terms',
                'accepted' => true,
                'accepted_at' => now(),
                'ip_address' => $request->ip(),
            ]);
            PrivacyConsent::create([
                'user_id' => $user->id,
                'consent_type' => 'privacy',
                'accepted' => true,
                'accepted_at' => now(),
                'ip_address' => $request->ip(),
            ]);

            if (!empty($data['community_id'])) {
                // Registration selection becomes the user's lifetime free community join.
                $community = Community::whereKey($data['community_id'])
                    ->where('status', 'active')
                    ->firstOrFail();
                $joinedAt = now();

                CommunityMember::firstOrCreate(
                    [
                        'user_id' => $user->id,
                        'community_id' => $community->id,
                    ],
                    ['joined_at' => $joinedAt]
                );

                CommunityJoinHistory::create([
                    'user_id' => $user->id,
                    'community_id' => $community->id,
                    'payment_id' => null,
                    'joined_at' => $joinedAt,
                    'left_at' => null,
                ]);
            }

            return $user;
        });

        Auth::guard('web')->login($user);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        NotificationDispatcher::citizenRegistered($user);

        return response()->json([
            'message' => 'Registration successful.',
            'user' => $this->userPayload($user->fresh()),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'identifier' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $identifier = trim($credentials['identifier']);
        $field = str_contains($identifier, '@') ? 'email' : 'mobile';
        $user = User::where($field, $identifier)->first();

        if (!$user || !Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'identifier' => ['The provided credentials are invalid.'],
            ]);
        }

        if ($user->account_status !== 'active') {
            return response()->json(['message' => 'Your account is suspended or inactive.'], 403);
        }

        Auth::guard('web')->login($user, (bool) $request->boolean('remember'));
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return response()->json([
            'message' => 'Login successful.',
            'user' => $this->userPayload($user),
        ]);
    }



public function adminMe(Request $request): JsonResponse
{
    $admin = $request->user();
    $scope = AdminScope::describe($admin);

    return response()->json([
        'admin' => [
            'id' => $admin->id,
            'name' => $admin->name,
            'email' => $admin->email,
            'role_id' => $admin->role_id,
            'role' => $admin->role?->slug,
            'role_name' => $admin->role?->name,
            'status' => $admin->status,
            'username' => $admin->username,
            'must_change_password' => (bool) $admin->must_change_password,
            'state_id' => $admin->state_id,
            'district_id' => $admin->district_id,
            'community_id' => $admin->community_id,
            'state' => $scope['state'],
            'district' => $scope['district'],
            'community' => $scope['community'],
            'assigned_scope' => $scope,
            'permissions' => AdminPermissions::forRole(
                $admin->role?->slug
            ),
        ],
    ]);
}



    // REGISTRATION: SEND OTP
    public function sendRegistrationOtp(Request $request): JsonResponse
    {
        $settings = SystemSetting::first();
        if ($settings && ! $settings->allow_citizen_registration) {
            return response()->json(['message' => 'Citizen registration is currently disabled.'], 403);
        }

        $data = $request->validate([
            'fullName' => ['required', 'string', 'max:255'],
            'email' => [
    'required',
    'email',
    'max:255',
    Rule::unique('users', 'email')->whereNull('deleted_at'),
],

'mobile' => [
    'required',
    'string',
    'regex:/^\d{10}$/',
    Rule::unique('users', 'mobile')->whereNull('deleted_at'),
],
            'state' => ['required', 'string', 'max:255'],
            'district' => ['required', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:255'],
            'profession' => ['nullable', 'string', 'max:255'],
            'age_range' => ['nullable', 'string', 'max:30'],
            'language' => ['nullable', 'string', 'max:30'],
            'community_id' => ['nullable', 'integer', Rule::exists('communities', 'id')->where('status', 'active')],
            'profile_photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'terms' => ['accepted'],
            'privacy' => ['accepted'],
        ]);

        if (!empty($data['community_id'])) {
            Community::whereKey($data['community_id'])
                ->where('status', 'active')
                ->firstOrFail();
        }

        $email = strtolower($data['email']);

        if ($request->hasFile('profile_photo')) {
            $data['profile_photo'] = $request->file('profile_photo')
                ->store('profiles', 'public');
        }

        unset($data['email']);
        $data['email'] = $email;

        return $this->createAndSendOtp($email, 'register', $data);
    }

    // REGISTRATION: VERIFY OTP AND CREATE ACCOUNT
    public function verifyRegistrationOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'otp' => ['required', 'digits:6'],
        ]);

        $email = strtolower($data['email']);

        $challenge = $this->checkOtp($email, 'register', $data['otp']);

        if ($challenge instanceof JsonResponse) {
            return $challenge;
        }

        $payload = $challenge->payload;

        $user = DB::transaction(function () use ($payload, $email, $request, $challenge) {
            $role = Role::where('slug', 'registered-citizen')->firstOrFail();

            // User model uses the hashed password cast.
            // This random password is never shared with the user.
            $user = User::create([
                'name' => $payload['fullName'],
                'email' => $email,
                'mobile' => $payload['mobile'],
                'password' => Str::random(64),
                'role_id' => $role->id,
                'account_status' => 'active',
            ]);

            $user->forceFill([
                'email_verified_at' => now(),
            ])->save();

            $state = \App\Models\State::where('name', $payload['state'])->first();

            $district = $state
                ? \App\Models\District::where('state_id', $state->id)
                    ->where('name', $payload['district'])->first()
                : null;

            Profile::create([
                'user_id' => $user->id,
                'city' => $payload['city'],
                'state_id' => $state?->id,
                'district_id' => $district?->id,
                'profession' => $payload['profession'] ?? null,
                'age_range' => $payload['age_range'] ?? null,
                'preferred_language' => $payload['language'] ?? null,
                'profile_photo' => $payload['profile_photo'] ?? null,
            ]);

            foreach (['terms', 'privacy'] as $type) {
                PrivacyConsent::create([
                    'user_id' => $user->id,
                    'consent_type' => $type,
                    'accepted' => true,
                    'accepted_at' => now(),
                    'ip_address' => $request->ip(),
                ]);
            }

            if (!empty($payload['community_id'])) {
                // OTP registration community is the user's one lifetime free join.
                $community = Community::whereKey($payload['community_id'])
                    ->where('status', 'active')
                    ->firstOrFail();
                $joinedAt = now();

                CommunityMember::firstOrCreate(
                    [
                        'user_id' => $user->id,
                        'community_id' => $community->id,
                    ],
                    ['joined_at' => $joinedAt]
                );

                CommunityJoinHistory::create([
                    'user_id' => $user->id,
                    'community_id' => $community->id,
                    'payment_id' => null,
                    'joined_at' => $joinedAt,
                    'left_at' => null,
                ]);
            }

            $challenge->update(['consumed_at' => now()]);

            return $user;
        });

        $token = $user->createToken('jodo-auth')->plainTextToken;

        NotificationDispatcher::citizenRegistered($user);

        return response()->json([
            'message' => 'Registration successful.',
            'token' => $token,
            'user' => $this->userPayload($user),
        ], 201);
    }

    // LOGIN: SEND OTP
    public function sendLoginOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $email = strtolower($data['email']);

      
$user = User::where('email', $email)
    ->where('account_status', 'active')
    ->whereDoesntHave('role', function ($query) {
        $query->where('slug', 'admin');
    })
    ->first();

        if (!$user || $user->account_status !== 'active') {
            return response()->json([
                'message' => 'Unable to send OTP. Check your email or account status.',
            ], 422);
        }

        return $this->createAndSendOtp($email, 'login');
    }
   


public function adminLogin(Request $request): JsonResponse
{
    $data = $request->validate([
        'identifier' => [
            'nullable',
            'string',
            'max:255',
            'required_without:email'
        ],
        'email' => [
            'nullable',
            'string',
            'max:255',
            'required_without:identifier'
        ],
        'password' => ['required', 'string'],
    ]);

    // Existing email login remains supported.
    // Newly created admins can use username.
    $identifier = strtolower(trim(
        (string) ($data['identifier'] ?? $data['email'] ?? '')
    ));

    $admin = Admin::with('role')
        ->where(function ($query) use ($identifier) {
            $query->where('email', $identifier)
                ->orWhere('username', $identifier);
        })
        ->first();

    if (
        !$admin ||
        !Hash::check($data['password'], $admin->password)
    ) {
        return response()->json([
            'message' => 'Invalid admin username/email or password.',
        ], 401);
    }

    if ($admin->status !== 'active') {
        return response()->json([
            'message' => 'Your admin account is inactive.',
        ], 403);
    }

    $token = $admin->createToken('jodo-admin')->plainTextToken;

    $admin->update([
        'last_login_at' => now(),
    ]);

    $scope = AdminScope::describe($admin);

    return response()->json([
        'message' => 'Admin login successful.',
        'token' => $token,
        'admin' => [
            'id' => $admin->id,
            'name' => $admin->name,
            'email' => $admin->email,
            'role_id' => $admin->role_id,
            'role' => $admin->role?->slug,
            'role_name' => $admin->role?->name,
            'status' => $admin->status,
            'username' => $admin->username,
            'must_change_password' => (bool) $admin->must_change_password,
            'state_id' => $admin->state_id,
            'district_id' => $admin->district_id,
            'community_id' => $admin->community_id,
            'state' => $scope['state'],
            'district' => $scope['district'],
            'community' => $scope['community'],
            'assigned_scope' => $scope,
        ],
    ]);
}


 

   


    // LOGIN: VERIFY OTP
    public function verifyLoginOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'otp' => ['required', 'digits:6'],
        ]);

        $email = strtolower($data['email']);

        $challenge = $this->checkOtp($email, 'login', $data['otp']);

        if ($challenge instanceof JsonResponse) {
            return $challenge;
        }

       
$user = User::where('email', $email)
    ->where('account_status', 'active')
    ->whereDoesntHave('role', function ($query) {
        $query->where('slug', 'admin');
    })
    ->first();

        if (!$user) {
            return response()->json(['message' => 'Account not found or inactive.'], 422);
        }

        $challenge->update(['consumed_at' => now()]);

        $token = $user->createToken('jodo-auth')->plainTextToken;

        return response()->json([
            'message' => 'Login successful.',
            'token' => $token,
            'user' => $this->userPayload($user),
        ]);
    }

    // CREATE AND EMAIL OTP
    private function createAndSendOtp(
        string $email,
        string $purpose,
        ?array $payload = null
    ): JsonResponse {
        $settings = SystemSetting::first();
        $resendLimit = (int) ($settings?->otp_resend_limit ?? 5);
        $recentChallenges = OtpChallenge::where('email', $email)
            ->where('purpose', $purpose)
            ->where('created_at', '>=', now()->subMinute())
            ->count();
        if ($recentChallenges >= $resendLimit) {
            return response()->json([
                'message' => 'OTP resend limit reached. Please try again later.',
            ], 429);
        }

        OtpChallenge::where('email', $email)
            ->where('purpose', $purpose)
            ->whereNull('consumed_at')
            ->update(['consumed_at' => now()]);

        $otp = (string) random_int(100000, 999999);

        OtpChallenge::create([
            'email' => $email,
            'purpose' => $purpose,
            'otp_hash' => Hash::make($otp),
            'payload' => $payload,
            'expires_at' => now()->addMinutes((int) ($settings?->otp_expiry_minutes ?? 5)),
            'attempts' => 0,
        ]);

        try {
            Mail::raw(
                "Your JODO verification OTP is: {$otp}\n\nThis OTP expires in 5 minutes. Do not share it with anyone.",
                function ($message) use ($email) {
                    $message->to($email)
                        ->subject('JODO Email Verification OTP');
                }
            );
        } catch (\Throwable $e) {
    \Log::error('JODO OTP Mail Error: ' . $e->getMessage());

    return response()->json([
        'message' => 'Unable to send OTP email.',
        'error' => config('app.debug') ? $e->getMessage() : 'Mail configuration error',
    ], 500);
}

        return response()->json([
            'message' => 'OTP sent successfully. Please check your email.',
            'expires_in' => 300,
        ]);
    }

    // VERIFY OTP AND CHECK ATTEMPTS
    private function checkOtp(
        string $email,
        string $purpose,
        string $otp
    ): OtpChallenge|JsonResponse {
        $settings = SystemSetting::first();
        $attemptLimit = (int) ($settings?->login_attempt_limit ?? 5);
        $challenge = OtpChallenge::where('email', $email)
            ->where('purpose', $purpose)
            ->whereNull('consumed_at')
            ->latest()
            ->first();

        if (!$challenge) {
            return response()->json([
                'message' => 'OTP not found. Please request a new OTP.',
            ], 422);
        }

        if ($challenge->expires_at->isPast()) {
            $challenge->update(['consumed_at' => now()]);

            return response()->json([
                'message' => 'OTP expired. Please request a new OTP.',
            ], 422);
        }

        if ($challenge->attempts >= $attemptLimit) {
            $challenge->update(['consumed_at' => now()]);

            return response()->json([
                'message' => 'Maximum OTP attempts reached. Request a new OTP.',
            ], 429);
        }

        if (!Hash::check($otp, $challenge->otp_hash)) {
            $attempts = $challenge->attempts + 1;

            $challenge->update([
                'attempts' => $attempts,
                'consumed_at' => $attempts >= $attemptLimit ? now() : null,
            ]);

            return response()->json([
                'message' => 'Invalid OTP.',
                'attempts_remaining' => max(0, $attemptLimit - $attempts),
            ], 422);
        }

        return $challenge;
    }


   
public function logout(Request $request): JsonResponse
{
    $accessToken = $request->user()->currentAccessToken();
    if ($accessToken && !$accessToken instanceof TransientToken) {
        $accessToken->delete();
    }

    return response()->json([
        'message' => 'Logout successful.',
    ]);
}


    public function user(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->userPayload($request->user())]);
    }

  
private function userPayload(User $user): array
{
    $user->load([
        'profile.state',
        'profile.district',
        'role',
        'communityMemberships.community',
    ]);

    // Get all joined communities
    $communities = $user->communityMemberships
        ->pluck('community')
        ->filter()
        ->values();

    // Keep first community for backward compatibility
    $firstCommunity = $communities->first();

    return [
        'id' => $user->id,
        'name' => $user->name,
        'email' => $user->email,
        'mobile' => $user->mobile,
        'account_status' => $user->account_status,
        'email_verified_at' => $user->email_verified_at,
        'created_at' => $user->created_at,

        'role' => $user->role?->only([
            'id',
            'name',
            'slug',
        ]),

        'profile' => $user->profile,

        // Single community for old frontend compatibility
        'community' => $firstCommunity,

        // All joined communities
        'communities' => $communities,
    ];
}

}
