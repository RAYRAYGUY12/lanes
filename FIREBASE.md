# Turning on Google sign-in

About 15 minutes, once. Read the terms with a parent before you accept them.

## 1. Make the project
1. Go to https://console.firebase.google.com and create a project. You can turn Google Analytics off; the app doesn't use it.
2. Stay on the free Spark plan. Don't add a card.

## 2. Turn on sign-in
1. Open **Authentication**, choose **Get started**, then **Google**, switch it on and save.
2. Under **Authentication > Settings > Authorized domains**, add `rayrayguy12.github.io`.

## 3. Make the database
1. Open **Firestore Database** and create one. Pick a location near you and **production mode**.
2. Open its **Rules** tab, replace everything with the contents of `firestore.rules`, and change `you@example.com` to the Google address you'll sign in with. Publish.
   Only change the address in the console. This repository is public.

## 4. Tell Google where the app lives
1. Go to https://console.cloud.google.com/apis/credentials and pick the same project.
2. Open the OAuth client called **Web client (auto created by Google Service)**.
3. Under **Authorized JavaScript origins** add `https://rayrayguy12.github.io`
4. Under **Authorized redirect URIs** add `https://rayrayguy12.github.io/lanes/` (keep the last slash). Save.

## 5. Send Claude three values
- **Client ID** from step 4. It ends in `.apps.googleusercontent.com`.
- **Project ID** and **Web API key**, from Firebase under **Project settings > General**. If there is no Web API key yet, add a web app there first.

These three are public by design. Never send or publish the **client secret** shown beside the client ID; the app doesn't use it.

## Before anyone else signs in
Their food and weight would be stored in your project, so the rules only let in the addresses you list. Write a privacy policy before you add other people or remove that list.
