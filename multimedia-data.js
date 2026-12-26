// Paige Industries Multimedia Company - preview data (Dec 16, 2026). Edit here; multimedia.js renders it.
// GAMES: the revolving game slot. Images reuse the existing site card art.
window.MM_GAMES=[
 {id:"kilumen",title:"Kilumen",sub:"Start of a Journey",tag:"Alpha · Playable now",img:"assets/home/kilumen-card.webp",
  blurb:"A 2D open-world creature battler. Find, raise and battle creatures across a wide world.",page:"/games/kilumen.html",play:"/kilumen/"},
 {id:"boundwake",title:"Boundwake",sub:"Fantasy life",tag:"Alpha · Playable now",img:"assets/home/boundwake-card.webp",
  blurb:"A fantasy life sim. Age a year at a time, train skills, awaken mana, enter tournaments, and walk the realms.",page:"/games/boundwake.html",play:"/boundwake/"},
 {id:"lifeline",title:"Lifeline",sub:"",tag:"Playable now",img:"assets/home/lifeline-card.webp",
  blurb:"A text life sim. Tap Age, live a year, and decide what kind of life it turns into: school, jobs, love, fame.",page:"/games/lifeline.html",play:"/play/"},
 {id:"riftward",title:"Riftward",sub:"",tag:"In maintenance",img:"assets/home/riftward-card-v2.webp",
  blurb:"A 2D fantasy MMO RPG. Roam the Briar Gate wilds, fight wolves and field bosses, farm, fish, craft and build your town alongside other players.",page:"/games/riftward.html",play:null},
 {id:"slime-world",title:"Life of a Trash Mob",sub:"Slime World",tag:"In development",img:null,
  blurb:"You're a slime, the little monster every hero smacks on the way to the real fight. Rise from trash mob to legend.",page:"/games/slime-world.html",play:null},
 {id:"bellmont",title:"Bellmont",sub:"Life or Death",tag:"In development",img:null,
  blurb:"Your parents left a debt, and the loan shark wants it paid. Work odd jobs, earn trust, learn a trade in a 3D low-poly town.",page:"/games/bellmont.html",play:null},
 {id:"card-lounge",title:"3D Card Lounge",sub:"Blackjack Classic",tag:"Playable now",img:"assets/home/card-lounge-card.webp",
  blurb:"A 3D casino lounge with play-money chips. Blackjack Classic is live: side bets, free borrow up to 10,000, and beginner guidance. More tables coming.",page:"/card-lounge/",play:"/card-lounge/"},
];

// NOVELS: the revolving novel slot, shown inside the WordPad-style window.
// pages[] = the "document" pages the slot turns through. Only text already published on the site is used.
window.MM_NOVELS=[
 {id:"sote",title:"The Start of the End",series:"Aether Bound, Book 1",author:"Gary Hight",file:"The_Start_of_the_End.docx",
  cover:"assets/home/sote-cover.webp",
  pages:[
   {heading:"The Start of the End",paras:["In Lumara Spire, progress comes with a collar.",
     "The Brace clicks around a wrist and takes a piece of a person's life force for a coin and the right to walk the streets. Most people take the trade. Lance, a barefoot orphan from the underbelly, has no one to offer him to the line. He learns early that the city is safer if it never learns his name.",
     "Then a baker finds him and gives him one. She also gives him the first warm room he has ever stood in. For a while the bakery is enough."]},
   {heading:"Chapters",paras:["Chapter 1 · The Sigil of the Divide (webtoon out now)","Chapter 2 · Golden Marks and Sunlit Brats (webtoon out now)","Chapter 3 · Thorns, Tears, and Narrow Escapes (webtoon in production)"]}
  ],
  links:[
   {label:"Wattpad",url:"https://www.wattpad.com/story/417435830"},
   {label:"WebNovel",url:"https://www.webnovel.com/book/the-start-of-the-end-by-gary-h_37176745500269305"},
   {label:"Scribble Hub",url:"https://www.scribblehub.com/series/2614965/the-start-of-the-end"},
   {label:"Webtoon",url:"https://www.webtoons.com/en/canvas/the-start-of-the-end/list?title_no=1178955"}
  ]}
];

// PAIGE RECORDS artists.
// Each release: youtube = free-listen YouTube video (null if none public yet).
// links = streaming links, filled in later when releases drop, e.g. {spotify:"https://...", appleMusic:"https://...", youtubeMusic:"...", amazonMusic:"...", deezer:"..."}.
//         Leave {} until then; the page shows only the platforms that have a URL.
window.MM_ARTISTS=[
 {id:"false-paradox",page:"/music/false-paradox.html",name:"False Paradox",kind:"Rock",placeholder:false,
  youtube:"https://www.youtube.com/channel/UCczzkfaQkxWxT9wd-QmBeMw",
  note:"Album Hollow Ritual · out January 15, 2027",
  releases:[
   {title:"Guesses With The Lights Off",type:"Official Audio",youtube:"ZGXJhhQ15lk",links:{}},
   {title:"Guesses With The Lights Off",type:"Short",youtube:"sGfJVc0ptxU",links:{}},
   {title:"Drag Me to the Altar",type:"Coming Friday 12/18 · Short",youtube:"SfR1m8YoNYI",links:{}}
  ]},
 {id:"gary-styles",page:"/music.html#gary-styles",name:"Gary Styles",kind:"EDM",placeholder:false,
  youtube:"https://www.youtube.com/channel/UCehjpjQ_OP7WIF7pcOBLtXg",
  note:"EDM · Paige Records",
  releases:[
   {title:"Bleeding",type:"Single",youtube:"dNYgJKLkUmM",links:{spotify:"https://open.spotify.com/album/4BsxyQqadMZ9zdr9M4zKi4",appleMusic:"https://music.apple.com/us/album/bleeding-single/6818566840",deezer:"https://www.deezer.com/album/1111720262"}},
   {title:"Magic",type:"Single",youtube:"Dz6G1GeqLvo",links:{}},
   {title:"Cold here",type:"Single",youtube:"XIKAUFPAf3s",links:{}},
   {title:"I saw the devil",type:"Single",youtube:"jDmhADtAPVg",links:{}},
   {title:"All for Nothing",type:"Single",youtube:"IJBvCQw3RdY",links:{}},
   {title:"Summer",type:"Single",youtube:"730dj9L568M",links:{}}
  ]}
];

// GAMES PAGE: Free Games (browser builds that already exist on this site) and Paid Games (Steam).
// steam: real Steam store URL only if verified; null = shown as a TODO placeholder link.
window.MM_FREE_GAMES=[
 {id:"kilumen",title:"Kilumen",sub:"Start of a Journey",tag:"Alpha",img:"assets/home/kilumen-card.webp",blurb:"A 2D open-world creature battler. Find, raise and battle creatures across a wide world.",play:"/kilumen/",page:"/games/kilumen.html"},
 {id:"boundwake",title:"Boundwake",sub:"Fantasy life",tag:"Alpha",img:"assets/home/boundwake-card.webp",blurb:"A fantasy life sim. Age a year at a time, train skills, awaken mana, enter tournaments, and walk the realms.",play:"/boundwake/",page:"/games/boundwake.html"},
 {id:"lifeline",title:"Lifeline",sub:"",tag:"Playable now",img:"assets/home/lifeline-card.webp",blurb:"A text life sim. Tap Age, live a year, and decide what kind of life it turns into: school, jobs, love, fame.",play:"/play/",page:"/games/lifeline.html"},
  {id:"card-lounge",title:"3D Card Lounge",sub:"Blackjack Classic",tag:"Playable now",img:"assets/home/card-lounge-card.webp",blurb:"A 3D casino lounge with play-money chips. Blackjack Classic is live: side bets, free borrow up to 10,000, and beginner guidance. More tables coming.",play:"/card-lounge/",page:null},
 {id:"heapstorm",title:"Heapstorm",sub:"No Quarter",tag:"Playable now",img:"assets/home/heapstorm-card.webp?v=20261224art1",blurb:"A fast, brutal multiplayer card game. Stack draw cards, bounce penalties with Reverse, swap hands in the storm, and survive. Play online with a room code or invite link, or play vs bots.",play:"/heapstorm/",page:null},
 {id:"riftward",title:"Riftward",sub:"",tag:"In maintenance",img:"assets/home/riftward-card-v2.webp",blurb:"A 2D fantasy MMO RPG set around Briar Gate. Currently being rebuilt.",play:null,page:"/games/riftward.html"}
];
window.MM_PAID_GAMES=[
 {id:"salty-slots",title:"Salty Slots Shooter",sub:"",tag:"Steam · planned",img:null,blurb:"Coming soon.",steam:null},
 {id:"unforgiven",title:"Unforgiven",sub:"",tag:"Steam · planned",img:null,blurb:"Coming soon.",steam:null},
 {id:"slime-world",title:"Life of a Trash Mob",sub:"Slime World",tag:"In development",img:null,blurb:"You're a slime, the little monster every hero smacks on the way to the real fight. Rise from trash mob to legend.",steam:null,page:"/games/slime-world.html"}
];

// WRITING pillar: Gary's webtoons (from the current site's webtoons list).
window.MM_WRITING=[
 {title:"The Start of the End",tags:"13+ · YA fantasy",img:"assets/home/sote-cover.webp",status:"Out now",url:"https://www.webtoons.com/en/canvas/the-start-of-the-end/list?title_no=1178955"},
 {title:"After Annie",tags:"16+ · Zombie drama",img:"assets/home/annie-cover-wide.webp",status:"Out now",url:"https://www.webtoons.com/en/canvas/after-annie/list?title_no=1179075"},
 {title:"I Use My War Skill for Girls",tags:"16+ · Isekai rom-com",img:"assets/home/warskill.webp",status:"Out now",url:null},
 {title:"Living in the Spotlight",tags:"Teen · Sports rom-com",img:"assets/home/spotlight-cover.webp",status:"In production",url:null}
];
