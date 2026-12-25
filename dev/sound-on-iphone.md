# Sending the sound to Gemini: what to check on an iPhone

Tried so far with the real Gemini on computer voices with noise added (below), and in a
computer's browser. Never with a real microphone or an iPhone.

1. **It works from the Home Screen.** Settings › Gemini › turn on Send voices to Google.
   The top should say "Gemini + sound". Say a few lines: subtitles change after a moment.
2. **The wait on mobile data.** A 9-second line is about 0.4 MB to send. After 4 seconds
   without an answer, the text is sent alone. If "The sound is not getting through to
   Google" shows often, the wait or the size needs changing.
3. **It really helps.** Say things the phone tends to mishear, with the switch on and off.
   Also try times ("half three") and two sentences in one go.
4. **Two people talking**, with Names on: each one's line should get the right translation.
5. **A long conversation**, 20 minutes or more: the app stays quick and does not reload.
6. **The cost** in Google AI Studio afterwards: probably 20 to 25 US cents an
   hour. That is an estimate: 16 was measured before Gemini also wrote down what it hears.
7. **Turning it off** while listening: the top goes back to "Gemini".

## Test with the real Gemini, 23 December 2026

80 new lines, half in each direction, marked by Claude without seeing which version wrote
each. The app's own listeners heard them; 55 were misheard.

| Wrong translations | Text only | Text and sound |
|---|---|---|
| 55 misheard lines | 32 | 17 |
| 25 lines heard correctly | 0 | 0 |
| Of all 80: little noise (19) | 0 | 0 |
| some noise (41) | 18 | 6 |
| a lot of noise (20) | 14 | 11 |
| Typical wait | 0.6 s | 1.1 s |

Gemini has to write down what it hears before it translates. Asked only for the
translation, it mostly followed the phone's mistakes: on 53 other misheard lines that cut
wrong translations only from 30 to 22, and it sometimes sent back the line untranslated.
