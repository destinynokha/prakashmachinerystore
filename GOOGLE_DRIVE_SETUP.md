# Google Drive videos

## Pasting links (works with no setup)

1. Upload the video to Google Drive.
2. Share it as **Anyone with the link → Viewer**.
3. In the dashboard, open a product, paste the link under **Videos**, click **Add link**, then save.

## Uploading from inside the portal (one-time setup)

1. Open <https://console.cloud.google.com/> with the store's Google account and create a project.
2. **APIs & Services → Library**: enable **Google Drive API**.
3. **Google Auth Platform** (OAuth consent screen): choose **External**, fill in the app name and
   support email, add the scope `https://www.googleapis.com/auth/drive.file`, then **publish** the app.
   While it is left in "Testing", only the test users you list can upload.
4. **Clients → Create client → Web application**. Under **Authorised JavaScript origins** add
   `https://prakashmachinerystore.com`, `https://www.prakashmachinerystore.com` if used, and
   `http://localhost:8788` for local testing.
5. Copy the **Client ID**. On the website open **Dashboard → Settings**, paste it, turn on
   **Allow staff to upload videos**, save, then click **Connect Google Drive** and approve.
   Do **not** enter a client secret anywhere.

Google's permission lasts about an hour. After that, the next upload opens Google's window again
for a quick confirmation. Each staff member gives permission with their own Google account.

Videos upload into a folder called **PMS Product Videos** in the Drive of whoever is uploading, and
are shared as "anyone with the link can view". The portal can only see files it created itself.

## Things to know

- Drive processes a new video for a few minutes before it plays.
- Videos use the uploader's Drive storage.
- Drive limits playback of very popular files for a day ("download quota exceeded").
- Removing a video from a product does not delete the file in Drive.
