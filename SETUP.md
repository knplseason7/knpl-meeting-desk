# KNPL Meeting Desk – one-time setup (about 15 minutes)

Do all of this on a laptop, signed in to **knplone@gmail.com**. Meetings, the attendee Sheet and the rule files all live in this account.

## 1. Create the backend
1. Open **sheets.new** and name the sheet **KNPL Meeting Desk**.
2. Go to **Extensions → Apps Script** and rename the project to *KNPL Meeting Desk*.
3. Delete everything in `Code.gs` and paste in `apps-script/Code.gs` from this repo.
4. Go to **Project Settings (⚙)**, tick **"Show appsscript.json"**, then replace `appsscript.json` with `apps-script/appsscript.json`. This turns on the Calendar service (for Meet links) and the Drive service (for the rule books).
5. In **Project Settings → Script properties**, add `GEMINI_API_KEY` with your key from aistudio.google.com/apikey.
6. In the editor, choose **setup** in the function list, press **Run** and allow the permissions.
   The log shows the **SECRET KEY**. Copy it and keep it private.
   When Google asks for permission, allow it (the meeting room needs "Connect to an external service").
   Setup creates the Sheet tabs (**Contacts, Checkins, Votes, QuizAnswers**) and the Drive folders **KNPL Rules & Data** and **KNPL Meeting Desk Files**.
7. Go to **Deploy → New deployment → Web app**. Set Execute as **Me** and Who has access **Anyone**, press Deploy, and copy the **Web app URL**.

## 2. Connect the Desk
1. Open https://knplseason7.github.io/knpl-meeting-desk/ and go to **Settings**.
2. Paste the Web app URL and the secret key, then press **Save & connect**. It should show "Connected – knplone@gmail.com · AI ready".
3. Send the Web app URL to Claude (not the key), so the members' page can reach the backend.
4. **Admin:** in Settings, press **Copy admin link** and send it privately to the admin. They open it once and get the same console.
5. **Meeting room (Daily):** sign in at dashboard.daily.co with knplone@gmail.com → **Developers** → copy the **API key** → paste it in **Settings → 🎥 Meeting room → Save key**. The key is kept only in the Apps Script. Free: 10,000 participant-minutes a month.

## 3. Rule files for the AI
In the Desk, go to **Rules & data → ⬆ Upload file** and upload:
- KNPL-7 Mega Auction Rule Book Rev. 4 (Final)
- KNPL-7 Presenter Guide (latest)
- KNPL Franchise Ownership Rule Book V15.7
- `KNPL-7_Decisions_and_Reasoning_Log.md`, the reasons behind the decisions (sent separately and kept out of this public repo)

To update a file before a meeting, press **⬆ New version** on it. The old version moves to "Old rule versions" and the AI stops reading it.

When something new is decided, use **📝 Add a decision to the log**. The decision is added to the Google Doc "KNPL-7 Decisions Log (live)", and the AI uses it from the next question.

**🔒 Never reveal** in Settings lists the things the AI will never say, such as players' preferred teams and category quotas.

## 4. People
Go to **People → Paste a list** and add Name, WhatsApp, Role and Team (copy straight from Excel). Roles are Core Committee Member, Core Committee Member & Owner, Sub Committee Member, Owner, Drafted Player, Player and Auction Helping Player. Anyone who checks in with a new number is added automatically.

## 5. A meeting, start to finish
1. **+ New meeting**: fill in the heading on screen, title, sub-heading, presenter, moderator, date/time and agenda. 
2. **📲 Share**: pick the people (by role or one by one) and the message (Invitation, Timing update, Reminder, Check-in link, Guide). Then choose **Send one by one**, which gives each person their own check-in link, or **Send to a group**.
3. **✏️ Edit / timing**: when you change the time, send the Timing-update message to the invitees.
4. On the day, press **▶ Open console**, then **▶ Join now** in the Meeting room. Members open their link, enter their mail ID (first time only: also their WhatsApp number) and tap **Ask to join**; tap **Admit** in People → Waiting to join. To show slides, open **🖥 Meeting screen** and use **Present now** → that window.
5. Members tap their link to check in. Their page only shows ✋ Raise hand, polls and the quiz.
6. **✋ Hands**: 🎤 Give floor asks the person to unmute; 🔇 mutes them at once; Mute all mutes everyone. Only the person can switch their own mic on (same as Google Meet).
7. **End**: Leave → **End call for everyone**. Attendance = everyone who entered the room.
7. **💡 Ask**: you get a short answer, a one-line reason and the source. Press **Show on screen** if you want everyone to see it. **Ask Claude ↗** copies the question for your own Claude, which can search your past KNPL chats.
8. **🧠 Quiz**: press ✨ Make quiz, check the questions, then ▶ Start. Results come in live; press 🔍 Explain on weak questions, then Close & reveal answers.
9. **📄 Minutes** and **📘 Malayalam guide**: the guide PDF is saved to Drive and shared with the present/absent list. **Send to absentees ›** messages each absent person.
