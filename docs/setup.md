# Set up a private Cannes Duo club

One person sets up a Supabase project for both phones. Allow time to verify an email address on each phone. You can install the test APK and use the local journey before setting up the project.

## 1. Create the project

1. Open the [Supabase Dashboard](https://supabase.com/dashboard) and sign in. Choose **New project** and an organization. Create an organization if prompted.
2. Name the project **Cannes Duo**, choose a nearby region, and let Supabase generate a strong database password. Save it in your password manager. The two phone users do not need this password.
3. Choose **Create new project** and wait for it to finish. Use a fresh project dedicated to Cannes Duo. The app creates a profile whenever a person signs up in this project.

## 2. Set up the database

1. Open the [database setup file](../supabase/migrations/202612010001_duo.sql). On GitHub, use the copy button in the file viewer to copy the entire file.
2. In your Supabase project, choose **SQL Editor**, then **New query**. Paste the file and choose **Run** once.
3. Wait for the success message. Under **Table Editor**, the four tables start with `duo_`. The film table contains 197 IDs. The other tables fill as people use the app. Row Level Security is enabled by the setup file.

## 3. Turn on email confirmation and recovery

1. Under **Authentication**, open **Sign In / Providers** (sometimes **Providers**). Enable **Email**, **Allow new users to sign up**, and **Confirm email**. Leave anonymous sign-ins disabled. Set the minimum password length to 10 or more. The app accepts at least 10 characters when setting a password.
2. Open **Authentication → Emails → Templates**. Select **Confirm signup**. Copy the contents of the [confirmation email template](../supabase/templates/confirm.html) into the message body and save. Repeat for **Reset password** with the [recovery email template](../supabase/templates/recovery.html). Each template contains the literal text `{{ .Token }}`. This lets a phone user type the code from the message into the APK.
3. For a small private test, Supabase's default email sender restricts delivery to addresses on the Supabase project organization's team. Use this option only when both recipients already belong to that team. To deliver to ordinary app users, open **Authentication → Emails → SMTP Settings**, enable custom SMTP and use a transactional email provider. In that provider, verify your sender address or domain as instructed, create SMTP credentials, and copy its sender address, host, port, username and password into the matching **Supabase dashboard** fields. Save. The email provider's SMTP instructions identify the exact values. Keep those credentials in the dashboard and your password manager.
4. If a code is delayed, check the spam folder and the address entered in the app. Supabase's **Authentication → Logs** shows delivery and rate-limit failures. Respect the resend interval shown by the provider. Codes expire according to the project's email settings.

## 4. Deploy username login

1. In the Supabase sidebar, choose **Edge Functions**. Choose **Deploy a new function → Via Editor**. Name it exactly `username-login`.
2. Open the [username login function](../supabase/functions/username-login/index.ts). Copy the entire file into the editor's `index.ts`, replacing the example. Choose **Deploy**.
3. Open this function's **Details** or **Settings**. Turn off **Verify JWT with legacy secret** (also called **Verify JWT**) for this function, and save. A person calls it before they have a login session. Supabase Auth checks their password before issuing a session. The database still enforces its access policies.
4. Supabase supplies the server-side environment variables used by the function. The editor code refers to their names. Leave their values on the server.

## 5. Connect both phones

1. In the dashboard open **Connect** for the project URL. Under **Settings → API Keys**, find the **Publishable key** beginning with `sb_publishable_`. These are the two public values the phones need. Send the same two values to your friend. Keep secret keys, the service-role key and the database password private.
2. Install the 2.1 test APK on each phone. Its package ID allows the original and the verified 2.0 test APK to stay installed. If Android asks for permission to install from the app that opened the APK, enable it for that installation.
3. In Cannes Duo, tap the gear or the account button on the friend tab. Enter the project URL and publishable key, then tap **ذخیرهٔ اتصال** (save connection). The app reopens. If you entered the wrong project, use **تغییر پروژه** (change project) while signed out.
4. Each person chooses **ساخت حساب** (create account), enters their own username, display name, email and password, and submits. Usernames accept 3–24 Latin letters, digits or underscores and ignore case. Display names can be Persian. Enter the emailed code in **تأیید کد ثبت‌نام** (confirm signup). For subsequent sign-ins choose **ورود به حساب** and use your username and password.
5. On one phone tap **ساخت باشگاه دونفره** (create club). Copy the invitation code and send it privately to your friend. On the other phone enter the code and tap **پیوستن با کد** (join). Once used, the invitation expires. To cancel an unused invitation or end an existing pairing, choose **قطع اتصال باشگاه**, then confirm. Both people keep their own films.
6. Mark a film on one phone. With both apps open and online, the partner mark appears in the film archive after the next refresh (normally within 12 seconds). When both mark a journey film, shared journey progress increases. The two archive-only films count in the watched list and are excluded from journey progress.

## Recover access

Choose **دریافت کد بازیابی** (get a recovery code), enter your verified email, then check your inbox. In **تعیین رمز با کد بازیابی**, enter your email, code and new password. The login form shows your username after recovery. Sign in again to reopen the same account and its watched list. No one needs to send a password to the other person or the project owner.

[Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp) · [Supabase API keys](https://supabase.com/docs/guides/api/api-keys)
