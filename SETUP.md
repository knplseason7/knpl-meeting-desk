# KNPL Meeting Desk – one-time setup (≈15 minutes)

Do all of this while signed in to the **KNPL Gmail (knplseason7)** on a laptop.

## 1. Create the backend
1. Open **sheets.new** → name the sheet **KNPL Meeting Desk**.
2. **Extensions → Apps Script.** Rename the project to *KNPL Meeting Desk*.
3. Delete everything in `Code.gs` and paste the contents of `apps-script/Code.gs` from this repo.
4. **Project Settings (⚙) → tick "Show appsscript.json"** → open `appsscript.json` and replace it with `apps-script/appsscript.json`. This turns on the Calendar (Meet links) and Drive (rule books) services.
5. **Project Settings → Script properties → Add property**
   - `GEMINI_API_KEY` = your Gemini key from aistudio.google.com/apikey (needed for the AI rules assistant and MoM polish).
6. Back in the editor, choose **setup** in the function list → **Run** → allow the permissions.
   The log shows the **SECRET KEY**. Copy it and keep it private.
   Setup also creates two Drive folders: **KNPL Rules & Data** and **KNPL Meeting Desk Files**.
7. **Deploy → New deployment → Web app**: Execute as **Me**, Who has access **Anyone** → Deploy → copy the **Web app URL**.

## 2. Connect the Meeting Desk
1. Open https://knplseason7.github.io/knpl-meeting-desk/ → **Settings**.
2. Paste the Web app URL and the Secret Key → **Connect**. You should see "Connected".
3. Send the Web app URL to Claude (not the key) so it can be set in `js/config.js` – that lets members' check-in pages reach the backend.

## 3. Load the rules for the AI assistant
Put rule books into the Drive folder **KNPL Rules & Data** (sub-folders are fine):
- Google Docs and Sheets are read directly.
- Word / Excel files are converted automatically.
- PDFs are read by the AI.
- Start with `KNPL_Rules_Knowledge_Base.md` (sent separately – not in this public repo).

Open **Rules & data** in the Desk to check every file shows ✓. When rules change, upload the new version; the assistant prefers the latest revision. Files marked *confidential* are never quoted.

## 4. Running a meeting
1. **Meetings → + New meeting**: title, who it is for, presenter, date/time, agenda. **Create Meet** makes the Google Meet link; **Invite** sends the bilingual WhatsApp invite.
2. At meeting time open **Live console** → **Open meeting screen**. In Google Meet, **Present → A tab / window → the Meeting Screen**. The console stays private on your side.
3. **Send check-in link** – members tap it on their phones to mark attendance and vote.
4. Use the **On screen** buttons (Welcome, Agenda, Whiteboard, Poll, Answer, Attendance, Break, Thank you).
5. A question comes up → type it in **Rules assistant** → check the answer and source → **Show on screen** if you want everyone to see it.
6. **Prepare minutes (MoM)** → polish with AI if you like → **PDF** or **WhatsApp**.
