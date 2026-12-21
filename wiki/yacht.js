// Keep these picks in listening order, independent of the catalogue sort.
const yachtShelves = [
  {
    key: "core",
    name: "Yacht essentials",
    note: "Try the piano bounce of What a Fool Believes, then the much slower sway of Black Cow.",
    ids: [
      "6Akq0FPmapHBU26A6r6brT",  // The Doobie Brothers - What a Fool Believes - 2009 Remaster
      "5WjsAEnkSWFnDViRAEuxwE",  // Michael McDonald - Keep Forgettin (Every Time You're Near)
      "33SpBVdgDldkvMaBB2Q9bW",  // Steely Dan - Black Cow
      "5AT5RnJRI7oWQ1L4umdWHc",  // Nick Decaro - Under The Jamaican Moon
      "2KaA0Tgl3RmQLzcvLEtzLH",  // Kenny Loggins - Heart to Heart
      "3MshXF4YQRoFw82plcsUge",  // Robbie Dupree - Steal Away
      "6FfvAAnbFZccpec13BYxXp",  // Boz Scaggs - Lowdown
      "0cmaQopLg9utYXbdLG0S9v",  // TOTO - Georgy Porgy
      "6bzwsAtj4TqaBysLDrGiO3",  // Donald Fagen - I.G.Y.
      "1u6NIFkDFjf4GrTRB7ubxs",  // Bobby Caldwell - What You Won't Do For Love
      "06hf5tF3vgvqOvjJRgy1e4",  // Ned Doheny - Get It Up For Love
      "0AQOxlo09lSKcRCUSU2agd",  // Player - Baby Come Back
      "62leJoS03BiNzdoQmb9ByN",  // Christopher Cross - Ride Like the Wind
      "0be5DOucST27vYCe9fYljz",  // Ambrosia - You're The Only Woman (You & I)
      "4d2oURUxzUhMuN7Vjvk4v9",  // The Doobie Brothers - Minute By Minute
      "7eAGh9IPBeVxbyUpaMcWVc",  // Steely Dan - Peg
      "0qnfAVtzFPY0pOGYpTkZeY",  // Michael McDonald - I Gotta Try
      "5iVtfy7DDcgNuBCGMOUsi5",  // Kenny Loggins - This Is It
      "1Ygf9RhP2N6QgCu9E0aBaW",  // Ned Doheny - Think Like A Lover
      "2zjs7VtYszHqh3gHcSHGJP",  // Bill LaBounty - Dream On
      "7zsDbM2NUO8vQocQ7uQWFZ",  // The Doobie Brothers - It Keeps You Runnin'
      "6lvCCmdYmmPMXtTcu823Cd",  // Bobby Caldwell - Open Your Eyes
      "1XPCdUd1xzds2D08kW2ykh",  // Robert Palmer - Every Kinda People
      "4ENP0PJSJWVFKccigqkIHD",  // Steely Dan - Hey Nineteen
      "2LzRr7ITJuQjyYjB5IyPQg",  // Steely Dan - Deacon Blues
      "5QRTHDbYtRMfM0H8LvGOvJ",  // Bryne & Barnes - Love You Out Of Your Mind
      "1OpOBarPBwCi56P1i04Qdy",  // Daryl Hall & John Oates - I Can't Go for That (No Can Do)
      "7hvwBRJ6DyDfCeBmBvAvqm",  // Ned Doheny - A Love Of Your Own
      "38ZSk54PgmcQZoMLIQbAda",  // Ace - How Long
      "4c8EbIGb983AA6eGenjITV",  // Andrew Gold - Never Let Her Slip Away
      "3RHJ8LrRnNPkcVVks55i3x",  // Boz Scaggs - What Can I Say
      "3pOxaKtjlZflHx6HAhniZK",  // Steely Dan - FM
      "2vdGLCXwH5Hzp9KBxTWHZT",  // Rob Mehl - House On the Rock
      "1qjrYozGqc7upUgfN776lZ",  // Daryl Hall & John Oates - Sara Smile
      "5DcRDETkCSILfPTX02Bw6D",  // James Ingram - Yah-Mo Be There
      "3UTGUg0joTS5EB8YAD7W28",  // Ned Doheny - To Prove My Love
      "5u7zh7RF4IYId8RkAnQno2",  // Bobby Caldwell - Down For The Third Time
      "5TnZfdoBbRP6mpAcx3OGrS",  // Michael Franks - On My Way Home to You
      "4remf8hQHkZ4nXhOpNTMw4",  // Lion & The Lamb - All For You
      "5sLrS8pTG2q00SDpzM7Kec",  // Leo Sayer - Easy To Love
    ]
  },
  {
    key: "west",
    name: "West Coast and AOR",
    note: "Put Josie beside Home At Last and listen to how differently the drums pull those two Aja cuts along.",
    ids: [
      "4i74K8KnsOQy8mC1cQ24NL",  // Steely Dan - Josie
      "2HyrLPJTZ4qDpWJ6qnu0Ke",  // Donald Fagen - New Frontier
      "7rSTiGUJ17n509AFQ8qAog",  // Ned Doheny - What Cha’ Gonna Do For Me
      "5JIobM5qcmVROZLIAJz4gD",  // Erik Tagg - Got to Be Lovin' You
      "5DttBSzJmBOaPS0x5hJard",  // Jim Messina - Do You Want To Dance
      "1s16yZ0cyNAJJT1iUVMwam",  // Niteflyte - If You Want It
      "3DpaQCfOJQo09jLa1gFJk5",  // Batteaux - High Tide
      "4rJMVlcWta53qxlr4b5zrF",  // Steely Dan - Home At Last
      "1WBpYN1XCXEzFJeRMENJMB",  // Special Occasion - Flyin' to Santa Barbara
      "0eUQjgjfODDPqTpwzjynYx",  // Steve Verdugo - Martinique
    ]
  },
  {
    key: "soul",
    name: "The soul side",
    note: "Start with Chaka Khan and follow the bass all the way to Nights Over Egypt.",
    ids: [
      "7e176FKv7cq6SG9EXYMLoQ",  // Chaka Khan - What Cha' Gonna Do for Me
      "6jZXAOHmvseRsqxYCbexTJ",  // Leon Ware - Why I Came to California
      "3sLGLmgFl7vfkLxtbjQVAZ",  // George Benson - Give Me the Night
      "57nTGfnZJSytMCCVpM18ND",  // Randy Crawford - You Might Need Somebody
      "4TxBGpTxrNvRNhF39Dl3NQ",  // Al Jarreau - Mornin'
      "68VCCqeujyd3SqmYAWB0lZ",  // The Jones Girls - Nights Over Egypt
      "6sie6gBxTyeelQdKrHPL84",  // Patti Austin & James Ingram - Baby, Come To Me
      "7fkTTjxihD1R413FKEknM3",  // Jaye P. Morgan - Can't Hide Love
      "6mKG7En53U9BtGbUip0BPj",  // Googie Coppola & Tom Coppola - Shine the Light of Love
      "3VYZG4FpwyUeTrESuvbiJm",  // Daryl Hall & John Oates - She's Gone
    ]
  },
  {
    key: "late",
    name: "Jazz after hours",
    note: "Let the drums at the end of Aja run out, then give Michael Franks the room to whisper.",
    ids: [
      "0zS5yED1tcpP5gXTTj0IL0",  // Michael Franks - The Lady Wants to Know
      "2cgNpsfZcBzdgeNPEeCnue",  // Steely Dan - Aja
      "75HRAtLJSlNyPkMPezPg8M",  // Twennynine & Lenny White - Morning Sunrise
      "4ShsfZdmWPQ5egE33ccsqc",  // George Benson - Valdez in the Country
      "0c7PBMKH6mziKba9pjt8qR",  // Yasuko Agawa - L.A. Night
      "0zoGVO4bQXG8U6ChKwNgeg",  // Taeko Onuki - 4:00A.M.
      "2aaOJJd2fBkd4es7vI2h2a",  // Makoto Matsushita - Love Was Really Gone - 2018 Remaster
      "4o2td8t1oO5MdI0ahSi32h",  // Leon Ware - Rockin' You Eternally
      "2DcSehEocZhDogCJKCnXb3",  // Sade - Your Love Is King
      "498gBRuOR0Bmxerj3DzWKe",  // Grover Washington, Jr. - Summer Song
    ]
  },
  {
    key: "modern",
    name: "Yacht rock today",
    note: "Pick out the voices on Show You The Way, then hear how Young Gun Silver Fox stack theirs on Kids.",
    ids: [
      "6LzsF8g3MnyspvcPvlBcC3",  // Thundercat & Michael McDonald & Kenny Loggins - Show You The Way
      "6TW4bM3L1tyiUlCnQUkS1U",  // Young Gun Silver Fox - Kids
      "0V89nsFheV3s799gQk6CiB",  // Young Gun Silver Fox - Moonshine
      "1hnpuz6w2xM6zw3J9IskGX",  // Young Gun Silver Fox - Winners
      "34OVc2NvUGP5jGzPcME2ge",  // Bobby Caldwell & Jack Splash & Mayer Hawthorne - Game Over
      "3bG5hAInbAelOgp9mM9fy2",  // New Visionaries & Joel Sarakula & Phil Martin - The Sunshine
      "4w4VTLACEFBlvv5f1M94Gm",  // Andre Solomko - Summer 79
    ]
  },
];

const yachtRuns = [
  {
    name: "Under the Jamaican moon",
    note: "From Nick DeCaro to the family resemblance between What a Fool Believes and Steal Away.",
    ids: [
      "5AT5RnJRI7oWQ1L4umdWHc",  // Nick Decaro - Under The Jamaican Moon
      "1OpOBarPBwCi56P1i04Qdy",  // Daryl Hall & John Oates - I Can't Go for That (No Can Do)
      "6FfvAAnbFZccpec13BYxXp",  // Boz Scaggs - Lowdown
      "7eAGh9IPBeVxbyUpaMcWVc",  // Steely Dan - Peg
      "6Akq0FPmapHBU26A6r6brT",  // The Doobie Brothers - What a Fool Believes - 2009 Remaster
      "3MshXF4YQRoFw82plcsUge",  // Robbie Dupree - Steal Away
    ],
    why: [
      "Start with the gentle lilt under DeCaro’s voice. Tap along through the gaps between his lines.",
      "Keep tapping as Hall and Oates come in. Wait for the bass to settle before the first word.",
      "Stay with the bass on Lowdown and listen for the little flicks of guitar above it.",
      "Catch the guitar again on Peg. By the chorus, try singing the high backing part instead of the tune.",
      "Follow that high voice into the chorus of What a Fool Believes, then go back for the piano pattern.",
      "Try humming that piano part over the start of Steal Away. See how far you get before the tunes part company.",
    ]
  },
  {
    name: "One question, two voices",
    note: "Ned Doheny and Chaka Khan ask the same question. By the last track it’s four in the morning.",
    ids: [
      "7rSTiGUJ17n509AFQ8qAog",  // Ned Doheny - What Cha’ Gonna Do For Me
      "7e176FKv7cq6SG9EXYMLoQ",  // Chaka Khan - What Cha' Gonna Do for Me
      "6jZXAOHmvseRsqxYCbexTJ",  // Leon Ware - Why I Came to California
      "3sLGLmgFl7vfkLxtbjQVAZ",  // George Benson - Give Me the Night
      "68VCCqeujyd3SqmYAWB0lZ",  // The Jones Girls - Nights Over Egypt
      "0zoGVO4bQXG8U6ChKwNgeg",  // Taeko Onuki - 4:00A.M.
    ],
    why: [
      "Listen to the way Doheny spaces out the words of the title. Keep his phrasing in your head.",
      "Here’s the same tune in Chaka Khan’s hands. Hear how much more she makes of that last word.",
      "Try stepping straight from Chaka Khan into Leon Ware. The pulse barely changes as the voices trade lines.",
      "Try singing the little guitar figure on Give Me the Night. It carries on a conversation of its own.",
      "Move down to the bass on Nights Over Egypt. Count how often it curls back on itself under the harmonies.",
      "Carry that bassline into Taeko Onuki’s opening bars. Wait for the voices to swell around the refrain.",
    ]
  },
  {
    name: "The voices come back",
    note: "Follow a saxophone into a slow set and see who turns up on Thundercat’s record.",
    ids: [
      "2cgNpsfZcBzdgeNPEeCnue",  // Steely Dan - Aja
      "2DcSehEocZhDogCJKCnXb3",  // Sade - Your Love Is King
      "6lvCCmdYmmPMXtTcu823Cd",  // Bobby Caldwell - Open Your Eyes
      "5WjsAEnkSWFnDViRAEuxwE",  // Michael McDonald - Keep Forgettin (Every Time You're Near)
      "2KaA0Tgl3RmQLzcvLEtzLH",  // Kenny Loggins - Heart to Heart
      "6LzsF8g3MnyspvcPvlBcC3",  // Thundercat & Michael McDonald & Kenny Loggins - Show You The Way
    ],
    why: [
      "Give Aja time. Follow the saxophone solo and listen for the drummer answering each burst.",
      "On Your Love Is King the saxophone gets there before the singer. Hear it slip in and out of her lines.",
      "Let the last sax phrase fade. The keyboard chords on Open Your Eyes leave Bobby Caldwell far more space.",
      "Keep the same pulse as Michael McDonald comes in. Listen for the clipped guitar between the beats.",
      "Hold on to the grain of McDonald’s voice as Kenny Loggins takes over. Listen for the lift into the chorus of Heart to Heart.",
      "Now pick out both voices on Show You The Way. Thundercat even gives them an introduction.",
    ]
  },
];
