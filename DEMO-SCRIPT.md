# Edgeveil demo script, 75 seconds, real screen recording

Record the actual app. No text slides. Every claim below happens on screen.

0:00 to 0:08. Hero. Voice: AnomaPay hides the middle of a payment. Edgeveil shows the edges, and proves one invoice without exposing your history. Click Run the guided demo.

0:08 to 0:20. Guided demo steps 1 and 2 land. Voice: First the gates. A Pay Address with a broken checksum is rejected. A real one, built from the Anoma SDK test keys, passes byte for byte. We even caught the docs saying Base64URL while the SDK source encodes Base58. Edgeveil follows the source.

0:20 to 0:32. Steps 3 and 4. Voice: A zero amount cannot be attested. The refusal lives in core logic, not just a disabled button. A valid invoice signs with the client label hidden. The salt never enters the receipt, so a hidden round amount cannot be brute forced.

0:32 to 0:45. Steps 5 and 6. Voice: Change the amount after signing and verification fails. Then the client countersigns the exact receipt hash with their own identity. The verifier pins the issuer fingerprint, so a stranger signing their own receipt is visibly a stranger.

0:45 to 0:55. Step 7 plus verifier panel. Voice: Later, one hidden field can be opened on its own. The rest stays hidden. Paste, upload or share link, the verifier checks signature, commitments, countersignature and the optional BSC payment edge anchor live.

0:55 to 1:08. Scroll to exposure scan, run it on the zero address, then trust panel. Voice: Before paying, see what a public BSC wallet reveals and who can infer what at each edge. What we do not claim: this is not a zero knowledge settlement proof. A live shield inside Edgeveil needs Heliax backend credentials we do not have, so we label that blocked instead of faking it.

1:08 to 1:15. Back to hero. Voice: See exposure. Pay privately. Prove selectively. Edgeveil, for the AnomaPay track.

Recording notes: use the guided demo button so timing is deterministic. Keep the verifier check list readable, zoom the browser to 110 percent. Do not show a real Pay Address, real client label or the private opening file contents beyond the demo values.
