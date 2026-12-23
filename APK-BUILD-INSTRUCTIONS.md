# Android APK build (phone + GitHub)

This project is a Next.js app with server API routes. The APK is an Android WebView wrapper
that opens the deployed web app. Keep the Next.js app hosted on Vercel (or another HTTPS host).

## 1. Upload to GitHub
1. Create a new GitHub repository.
2. Extract this ZIP on your phone.
3. Upload the contents of the extracted folder to the repository root.
   Make sure `.github/workflows/android-apk.yml` is included.
   If GitHub mobile does not let you upload folders, create `.github/workflows/`
   in the repository using the website's file editor and create `android-apk.yml`
   with the workflow content from this ZIP.

## 2. Deploy the web app
1. Import the GitHub repository into Vercel.
2. Deploy it.
3. Copy the deployed HTTPS URL, for example `https://your-project.vercel.app`.
4. Configure required environment variables in Vercel if this project needs them
   (database/API credentials). Redeploy after adding them.

## 3. Build the APK
1. In GitHub, open the repository.
2. Select **Actions** → **Build Android APK**.
3. Tap **Run workflow**.
4. Paste the Vercel HTTPS URL into **app_url** (include https://).
5. Start the workflow and wait until it turns green.
6. Open the completed workflow run → **Artifacts** → download
   **Copy-Trading-Platform-APK**.
7. Extract the downloaded artifact ZIP; install `app-debug.apk` on Android.

## Notes
- Do not enter API keys in the APK or commit them to GitHub.
- The APK requires internet access and the deployed website to be available.
- This workflow creates a debug APK for testing, not a Play Store release.
