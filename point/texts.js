// Texts of the pointing task. Consent adapted from the Town Walk consent approved by the user (2026-11-23/26); the
// changes are the task description, the duration, what is recorded and the placeholders in [BRACKETS], which the user
// fills in before the study goes live (user, 2026-11-28: adapt the Town Walk text; the user reviews it).
const CFG = {
  receiver: "https://script.google.com/macros/s/AKfycbxsq3tRpkAeGxzJxer-N-x7nsEFb2oDvs5yz3SQfjqQzQ2bPw3hfJd5shr8ZTVQqxg5/exec",   // BuildingViews receiver (user, 2026-11-28)
  prolificCode: "[PROLIFIC COMPLETION CODE]",
  sonaCreditUrl: "https://ucdavis.sona-systems.com/webstudy_credit.aspx?experiment_id=3985&credit_token=042e22e7ec694fce9d998a671c4ab8cb&survey_code=",   // SONA client-side completion URL from the user, 2026-11-28; the SONA ID is appended
  pay: "$5.00",                                       // user 2026-11-28: $5 per 30 minutes
  sonaFull: "0.5 SONA credits",                      // user 2026-11-28: 0.5 credit per 30 minutes
  consentVersion: "28 November 2026",                  // consent approved by the user 2026-11-28; SONA: no partial credit (user, same day)
  minutes: 30,
};

const T = {
  badLink: "This link is not complete, so the study cannot start. Please contact the research team.",
  returning: "You have already started this study, and it cannot be started again.",
  otherTask: "You have already taken part in a related study from our lab with these street photos, so you cannot take part in this one. Thank you for your interest.",
  noComputer: "This study needs a computer with a mouse and a screen at least 900 pixels wide. Please open the link on a computer.",
  welcome: sona => `Welcome. This study takes about ${CFG.minutes} minutes.\n\nPlease use a computer with a mouse, and keep this window full screen until the end.\n\n` +
    (sona ? `<b>Once you start, please finish the study in one go. If you close or reload this page, you cannot come back to it. You may stop at any time by pressing Q.</b>`
          : `<b>Once you start, please finish the study in one go. If you close or reload this page, you cannot come back to it, and an unfinished study cannot be completed.</b>`),
  consentTitle: i => `Consent to take part in research (${i} of 5)`,
  consent: sona => [
    `<b>Study:</b> Dynamic 3D attention in virtual reality (online street-photo study). <b>Investigator:</b> Dr. Joy Geng, University of California, Davis. <b>Version:</b> ${CFG.consentVersion}.\n\n` +
    `<b>Key information</b>\nYou are invited to take part in a research study. The purpose of the research is to understand how people link different views of a place and find their way in it.\n\n` +
    `You will see pairs of street photos of tall buildings and show on a small map where the second photo was taken, then answer a few short questions about yourself. The study takes about ${CFG.minutes} minutes and must be done in one sitting. It runs in full screen.\n\n` +
    `The risks are minimal. You may find the task tiring or boring. You will not benefit directly from taking part.\n\n` +
    (sona ? `Taking part is voluntary. You can stop at any time by pressing Q. Credit is given only for finishing the study (see page 4).`
          : `Taking part is voluntary. You can stop at any time by closing the page.`),
    `<b>What happens if I take part?</b>\n` +
    `- A short practice shows you how to answer, with the right answer after each practice pair. You can practise as often as you like.\n` +
    `- You then see about 60 pairs of photos. For each pair you show on a map where the second photo was taken, say how much the building helped, and click the building in both photos. There are short breaks.\n` +
    `- At the end you answer a short questionnaire about your sense of direction and a few questions about yourself (age, gender, dominant hand, and the device you used).\n\n` +
    (sona ? `Once you start, please finish the study in one go. If you close or reload the page, you cannot come back to it. To stop early, press Q.`
          : `Once you start, the study cannot be restarted. If you close or reload the page, you will not be able to come back to it.`),
    `<b>What information is collected?</b>\n` +
    (sona ? `We record your SONA ID (an anonymous code, not your name), your answers, where you clicked, your response times, when the page left full screen, and basic technical details (browser type and screen size). We do not ask for your name or contact details.\n\n`
          : `We record your Prolific ID, your answers, where you clicked, your response times, when the page left full screen, and basic technical details (browser type and screen size). We do not ask for your name, e-mail address or any other contact details.\n\n`) +
    `Your data are saved during the study as well as at the end, so if you stop partway, the part you completed is kept. If you would like your data removed, ` +
    (sona ? `e-mail qawan@ucdavis.edu with the date and time you took part. This is possible until your SONA ID has been replaced with a code; after that, we can no longer find your data.`
          : `send us a message through Prolific, quoting your Prolific ID. This is possible until your Prolific ID has been replaced with a code; after that, we can no longer find your data.`) + `\n\n` +
    `<b>How is my information protected?</b>\nThe data are stored in a password-protected University of California, Davis Google Drive account that only the research team can access. ` +
    (sona ? `Your SONA ID is used only to grant your credit and to prevent repeat participation. Before analysis, it is replaced with a code, and the link between the code and your SONA ID is kept separately. `
          : `Your Prolific ID is used only to make sure you are paid and to prevent repeat participation. Before analysis, it is replaced with a code, and the link between the code and your Prolific ID is kept separately. `) +
    `We cannot promise complete confidentiality. People responsible for overseeing research, such as the IRB and other University of California offices, may inspect the records.`,
    (sona ? `<b>Will I receive credit?</b>\nYou will receive ${CFG.sonaFull} if you finish the study; this is granted automatically. Credit is given only for finishing the study: if you stop early, by pressing Q or by closing the page, you do not receive credit. If you do not want to take part in research, other ways to earn the same course credit are available; ask your instructor. There is no cost to you.\n\n`
          : `<b>Will I be paid?</b>\nYou will be paid ${CFG.pay} through Prolific when you complete the study. Payment for studies that are not completed follows Prolific's rules. There is no cost to you.\n\n`) +
    `<b>Do I have to take part?</b>\nNo. Taking part is voluntary, and you may stop at any time without penalty${sona ? " by pressing Q" : " by closing the page"}. Your decision will not affect any relationship you have with UC Davis.\n\n` +
    `<b>Questions?</b>\nThe person in charge of this study is Dr. Joy Geng. If you have questions or concerns about the study, you can ${sona ? "e-mail the research team at qawan@ucdavis.edu" : "send a message to the research team through Prolific"} or call the Lead Researcher at 530-754-4586.\n\n` +
    `If you have questions about your rights as a research participant, or complaints about the research or the study team, you may contact the UC Davis Institutional Review Board (IRB) at (916) 703-9151, hs-irbadmin@ucdavis.edu, or 2921 Stockton Blvd, Suite 1400, Room 1429, Sacramento, CA 95817. The IRB is a group of people who oversee research. More information for research participants is at research.ucdavis.edu.`,
    `<b>Your rights when giving electronic consent</b>\n` +
    `- You have the right to a copy of this consent form, including a paper copy. You can ask the research team for one ${sona ? "at qawan@ucdavis.edu." : "through Prolific."}\n` +
    `- You have the right to give consent in a non-electronic format instead.\n` +
    `- If you change your mind about electronic consent, you can ask for it to be withdrawn; a copy will be kept for regulatory purposes.\n` +
    `- This electronic consent applies only to this research study.\n\n` +
    `<b>Your consent</b>\nBy clicking <b>I agree</b>, you confirm that you are 18 or older, that you have read this information, and that you agree to take part.\n\n` +
    `The street photos come from Mapillary and Panoramax; their photographers are credited on the <a href="../credits.html" target="_blank" rel="noopener">photo credits page</a>.`,
  ],
  declined: sona => sona ? "Thank you. You have chosen not to take part, and nothing has been recorded.\n\nYou may close this page."
                         : "Thank you. You have chosen not to take part, and nothing has been recorded.\n\nPlease return this study on Prolific.",
  sbsodIntro: "The following statements ask you about your spatial and navigational abilities, preferences, and experiences. After each statement, click a number to indicate your level of agreement with the statement. Click \"1\" if you strongly agree that the statement applies to you, \"7\" if you strongly disagree, or some number in between if your agreement is intermediate. Click \"4\" if you neither agree nor disagree.",
  // Santa Barbara Sense-of-Direction Scale (Hegarty et al., 2002), as used in Town Walk
  sbsod: [
    "I am very good at giving directions.",
    "I have a poor memory for where I left things.",
    "I am very good at judging distances.",
    "My \"sense of direction\" is very good.",
    "I tend to think of my environment in terms of cardinal directions (N, S, E, W).",
    "I very easily get lost in a new city.",
    "I enjoy reading maps.",
    "I have trouble understanding directions.",
    "I am very good at reading maps.",
    "I don't remember routes very well while riding as a passenger in a car.",
    "I don't enjoy giving directions.",
    "It's not important to me to know where I am.",
    "I usually let someone else do the navigational planning for long trips.",
    "I can usually remember a new route after I have traveled it only once.",
    "I don't have a very good \"mental map\" of my environment.",
  ],
  about: [
    {id: "age", q: "Age (in years)", type: "number"},
    {id: "gender", q: "Gender", opts: ["Female", "Male", "Non-binary", "Prefer not to answer", "Other"]},
    {id: "hand", q: "Dominant hand", opts: ["Right", "Left", "Ambidextrous (no strong preference)"]},
    {id: "pointer", q: "What did you use to click?", opts: ["Mouse", "Trackpad", "Touch screen", "Other"]},
    {id: "screen", q: "How big is your screen?", opts: ["Laptop", "Desktop monitor", "Other"]},
    {id: "known", q: "Did you recognise any of the buildings in the photos?", opts: ["No", "One or two", "Several"]},
    {id: "wrong", q: "Did anything go wrong? (optional)", type: "text", optional: true},
  ],
  quitAsk: "Do you want to stop the study now? If you stop now, you will not receive credit.",
  quitDone: `Thank you. You have stopped the study, and your answers so far have been saved.\n\nYou can now close this page.`,
  saveWait: "Saving your answers...",
  saveFailed: "Your answers could not be sent because of a connection problem. Please check your internet connection and click Try again. Do not close this page.",
  doneProlific: code => `You have finished, and your answers have been saved. Thank you.\n\nClick below to return to Prolific and record your completion. If the button does not work, your completion code is <b>${code}</b>.`,
  doneSona: "You have finished, and your answers have been saved. Thank you.\n\nClick below to return to SONA and receive your credit.",
};
