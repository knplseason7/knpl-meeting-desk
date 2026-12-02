/* Backend address (Apps Script Web App URL, knplone@gmail.com). Safe to publish:
   presenter actions need the secret key. */
window.TD_BACKEND = 'https://script.google.com/macros/s/AKfycby1_QkQidKo9vCQ_1ZXPeV9BC9GlZl6LtpBp9rZbFudgE-bzjiyKWNWlpLrAqLwpf2m/exec';
window.TD_DEMO = false;
window.KNPL_TEAMS = ['Kombans of Pataleeputhra', 'Madhura Mavericks', 'Mighty Midhilas', 'Kalinga United', 'Varahas of Vijayanagara', 'Kaaliyanz of Dwaraka', 'Guardians of Kamboja', 'Ayodhya Warriors', 'Jaguars of Jhansi', 'Gandhara Giants', 'Devils of Chithrakoot', 'Kurukshetra Yodhas', 'Vamos Vrindavan', 'Knights of Kanchi', 'Spartans of Nalanda', 'Panchaala Panthers'];
window.KNPL_ROLES = ['Core Committee Member', 'Core Committee Member & Owner', 'Core Committee Member & Drafted Player', 'Sub Committee Member', 'Sub Committee Member & Drafted Player', 'Owner', 'Drafted Player', 'Player', 'Auction Helping Player', 'Team Meeting Attendee'];
window.KNPL_ROLE_ML = { 'Core Committee Member': 'കോർ കമ്മിറ്റി അംഗം', 'Core Committee Member & Owner': 'കോർ കമ്മിറ്റി അംഗം & ഉടമ', 'Core Committee Member & Drafted Player': 'കോർ കമ്മിറ്റി അംഗം & ഡ്രാഫ്റ്റ് കളിക്കാരൻ', 'Sub Committee Member & Drafted Player': 'സബ് കമ്മിറ്റി അംഗം & ഡ്രാഫ്റ്റ് കളിക്കാരൻ', 'Sub Committee Member': 'സബ് കമ്മിറ്റി അംഗം', 'Owner': 'ടീം ഉടമ', 'Drafted Player': 'ഡ്രാഫ്റ്റ് ചെയ്ത കളിക്കാരൻ', 'Player': 'കളിക്കാരൻ', 'Auction Helping Player': 'ഓക്ഷൻ സഹായി', 'Team Meeting Attendee': 'ടീം മീറ്റിംഗ് പ്രതിനിധി' };
window.KNPL_ROLE_ICON = { 'Core Committee Member': '⭐', 'Core Committee Member & Owner': '🌟', 'Core Committee Member & Drafted Player': '⭐', 'Sub Committee Member & Drafted Player': '✦', 'Sub Committee Member': '✦', 'Owner': '👑', 'Drafted Player': '🏏', 'Player': '🏏', 'Auction Helping Player': '🤝', 'Team Meeting Attendee': '🎟' };
window.KNPL_TEAM_ROLES = ['Core Committee Member & Owner', 'Core Committee Member & Drafted Player', 'Sub Committee Member & Drafted Player', 'Owner', 'Drafted Player', 'Player', 'Auction Helping Player', 'Team Meeting Attendee'];
window.KNPL_SECRET_DEFAULT = 'Which team any player chose as his preferred team (Phase 2 team preference)\nAny category quota or any number of players planned for a category\nThe name of any trophy sponsor not publicly announced';

/* who may register a meeting mail ID: franchise owners, committee members, drafted players and approved team meeting attendees */
window.KNPL_MAIL_ROLES = ['Core Committee Member', 'Core Committee Member & Owner', 'Core Committee Member & Drafted Player', 'Sub Committee Member', 'Sub Committee Member & Drafted Player', 'Owner', 'Drafted Player', 'Team Meeting Attendee'];
window.KNPL_COMMUNITIES = ['Namboodiri', 'KNPL Legacy Member'];
