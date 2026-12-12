// Dec 12 2026 (Marc): estimated cost of the Pinceel comics we have no invoice for.
// rrp = Pinceel's European retail price for that exact ISBN (pinceel.be search, 12 Dec 2026), in cents.
// est = 64 % of rrp: what the 13 lines of Pinceel invoice #264255 cost us in the end, transport included
// (every one of them came to 64.0 % of its Pinceel price). Titles not on Pinceel by ISBN are left out on purpose.
// It is an ESTIMATE, kept apart from cost_cents: the first real invoice for a title sets cost_cents and wins.
export const COST_EST_2026_12_12 = [
  { isbn: "9781683962168", rrp: 1999, est: 1279 }, // Press Enter to Continue
  { isbn: "9781632159281", rrp: 2040, est: 1306 }, // Rumble 3: Immortal Coil
  { isbn: "9781606999486", rrp: 2299, est: 1471 }, // Cosplayers
  { isbn: "9781770464599", rrp: 2295, est: 1469 }, // Factory Summers
  { isbn: "9781770462793", rrp: 2995, est: 1917 }, // Hostage
  { isbn: "9781770461765", rrp: 2500, est: 1600 }, // Jerusalem
  { isbn: "9781770463370", rrp: 1895, est: 1213 }, // Pyongyang
  { isbn: "9781910593721", rrp: 3000, est: 1920 }, // Mozart in Paris
  { isbn: "9781606997406", rrp: 2499, est: 1599 }, // How to Be Happy
  { isbn: "9781606999592", rrp: 4499, est: 2879 }, // My Favorite Thing Is Monsters, Book One
  { isbn: "9781941250389", rrp: 1995, est: 1277 }, // Inappropriate
  { isbn: "9780984681402", rrp: 2995, est: 1917 }, // Voyeurs
  { isbn: "9781770462960", rrp: 1995, est: 1277 }, // Baking with Kafka
  { isbn: "9781770462540", rrp: 1995, est: 1277 }, // Mooncop
  { isbn: "9781888963144", rrp: 4995, est: 3197 }, // Bone: The Complete Saga
  { isbn: "9781770460607", rrp: 1995, est: 1277 }, // Hark! A Vagrant
  { isbn: "9781770462083", rrp: 1995, est: 1277 }, // Step Aside, Pops
  { isbn: "9781603090384", rrp: 2995, est: 1917 }, // Essex County
  { isbn: "9781506707495", rrp: 2999, est: 1919 }, // Hellboy in Hell (complete)
  { isbn: "9781910593264", rrp: 2755, est: 1763 }, // Haddon Hall: When David Invented Bowie
  { isbn: "9780861662371", rrp: 1920, est: 1229 }, // Wrinkles
  { isbn: "9781632156747", rrp: 999, est: 639 }, // Paper Girls 1
  { isbn: "9781626725461", rrp: 3000, est: 1920 }, // California Dreamin'
  { isbn: "9781770462694", rrp: 2635, est: 1686 }, // Fire!! The Zora Neale Hurston Story
  { isbn: "9781561634866", rrp: 1920, est: 1229 }, // Mister I
  { isbn: "9781950912261", rrp: 3000, est: 1920 }, // A Sister
  { isbn: "9781606996294", rrp: 6999, est: 4479 }, // Pogo (box set)
  { isbn: "9781250811899", rrp: 1800, est: 1152 }, // American Born Chinese
  { isbn: "9781683960836", rrp: 2299, est: 1471 }, // Blackbird Days
  { isbn: "9781606997918", rrp: 5999, est: 3839 }, // Hip Hop Family Tree 1–2 (box set)
  { isbn: "9781606999417", rrp: 4999, est: 3199 }, // Hip Hop Family Tree 3–4 (box set)
  { isbn: "9781914224072", rrp: 4800, est: 3072 }, // Thomas Girtin: The Forgotten Painter
  { isbn: "9781683965220", rrp: 1999, est: 1279 }, // Life of Che
  { isbn: "9781786751362", rrp: 1895, est: 1213 }, // Chernobyl: The Fall of Atomgrad
  { isbn: "9781683961086", rrp: 2999, est: 1919 }, // I, René Tardi, Prisoner of War in Stalag IIB, Vol. 1
  { isbn: "9781683969525", rrp: 2999, est: 1919 }, // Delights: A Story of Hieronymus Bosch
  { isbn: "9781907704888", rrp: 4000, est: 2560 }, // Eventually Everything Connects
  { isbn: "9781897299265", rrp: 2995, est: 1917 }, // Haunted
  { isbn: "9781683962908", rrp: 4999, est: 3199 }, // Perramus: The City and Oblivion
  { isbn: "9781681120973", rrp: 3000, est: 1920 }, // The Cross-Eyed Mutt
  { isbn: "9781506737300", rrp: 2499, est: 1599 }, // Death Strikes: The Emperor of Atlantis
  { isbn: "9798875000928", rrp: 2999, est: 1919 }, // Arsène Schrauwen
  { isbn: "9781782276180", rrp: 1999, est: 1279 }, // Esther's Notebooks 2: Tales from My Eleven-Year-Old Life
  { isbn: "9781606998502", rrp: 4999, est: 3199 }, // The Eternaut
  { isbn: "9781683965640", rrp: 7500, est: 4800 }, // A Book to Make Friends With
  { isbn: "9781506743509", rrp: 2999, est: 1919 }, // Naked City
  { isbn: "9781632150776", rrp: 1499, est: 959 }, // Saga, Vol. 4
  { isbn: "9781632154385", rrp: 1499, est: 959 }, // Saga, Vol. 5
  { isbn: "9781632155573", rrp: 998, est: 639 }, // Kaptara, Vol. 1: Fear Not, Tiny Alien
  { isbn: "9781984857194", rrp: 3500, est: 2240 }, // Watership Down: The Graphic Novel
  { isbn: "9781684153695", rrp: 1499, est: 959 }, // Coda, Vol. 2
  { isbn: "9781401227999", rrp: 2599, est: 1663 }, // The Sandman, Vol. 2: The Doll's House
  { isbn: "9781401285487", rrp: 1999, est: 1279 }, // The Sandman, Vol. 3: Dream Country
  { isbn: "9781401263119", rrp: 1999, est: 1279 }, // Batman: The Dark Knight Returns (30th anniversary)
  { isbn: "9781401240837", rrp: 3999, est: 2559 }, // The League of Extraordinary Gentlemen: The Omnibus Edition
  { isbn: "9781779504333", rrp: 1999, est: 1279 }, // Batman: Arkham Asylum
  { isbn: "9781534378315", rrp: 3999, est: 2559 }, // Black Kiss Omnibus
  { isbn: "9781534379114", rrp: 3999, est: 2559 }, // Vaughn Bodē's Complete Deadbone Erotica
  { isbn: "9781607067849", rrp: 999, est: 639 }, // Sex, Vol. 1: The Summer of Hard
  { isbn: "9781632152282", rrp: 1499, est: 959 }, // Sex, Vol. 3: Broken Toys
  { isbn: "9781683960263", rrp: 2499, est: 1599 }, // Ripple: A Predilection for Tina
  { isbn: "9781683968818", rrp: 2499, est: 1599 }, // Milky Way
  { isbn: "9781595823939", rrp: 3299, est: 2111 }, // Blacksad (Dark Horse)
  { isbn: "9781632158864", rrp: 1999, est: 1279 }, // Head Lopper, Vol. 1: The Island or a Plague of Beasts
  { isbn: "9781534305083", rrp: 1799, est: 1151 }, // Head Lopper, Vol. 2: Head Lopper & the Crimson Tower
  { isbn: "9781534313330", rrp: 1699, est: 1087 }, // Head Lopper, Vol. 3: Head Lopper & the Knights of Venora
  { isbn: "9781506707488", rrp: 1499, est: 959 }, // Hellboy Omnibus, Vol. 3: The Wild Hunt
  { isbn: "9798892155625", rrp: 4999, est: 3199 }, // Something Is Killing the Children, Omnibus 1
  { isbn: "9789061695325", rrp: 1790, est: 1146 }, // Colonel Baxter's Dutch Safari
  { isbn: "9783940304100", rrp: 2280, est: 1459 }, // Old Songs, New Songs
  { isbn: "9781935429005", rrp: 2499, est: 1599 }, // Akira, Vol. 1
  { isbn: "9781935429029", rrp: 2499, est: 1599 }, // Akira, Vol. 2
  { isbn: "9781935429043", rrp: 2499, est: 1599 }, // Akira, Vol. 3
  { isbn: "9781935429074", rrp: 2799, est: 1791 }, // Akira, Vol. 5
  { isbn: "9781932234565", rrp: 1495, est: 957 }, // Buddha, Vol. 1: Kapilavastu
  { isbn: "9781932234572", rrp: 1495, est: 957 }, // Buddha, Vol. 2: The Four Encounters
  { isbn: "9781974738809", rrp: 2800, est: 1792 }, // Tokyo These Days, Vol. 1
  { isbn: "9781770467187", rrp: 2495, est: 1597 }, // Second Hand Love
  { isbn: "9780867196191", rrp: 2035, est: 1302 }, // Barefoot Gen, Vol. 2: The Day After
  { isbn: "9781616551346", rrp: 2999, est: 1919 }, // Lone Wolf and Cub Omnibus, Vol. 1
  { isbn: "9781421561325", rrp: 3500, est: 2240 }, // Uzumaki (3-in-1 Deluxe Edition)
  { isbn: "9780593316924", rrp: 3000, est: 1920 }, // Esther's Notebooks (Pantheon hardcover)
  { isbn: "9781616557911", rrp: 2499, est: 1599 }, // The Hero, Book 2
  { isbn: "9781607069461", rrp: 999, est: 639 }, // Sex Criminals, Vol. 1: One Weird Trick
  { isbn: "9781632150165", rrp: 1499, est: 959 }, // Southern Bastards, Vol. 1: Here Was a Man
  { isbn: "9781302900359", rrp: 2399, est: 1535 }, // Patsy Walker, A.K.A. Hellcat!, Vol. 1: Hooked on a Feline
  { isbn: "9781632156310", rrp: 1499, est: 959 }, // The Wicked + The Divine, Vol. 3: Commercial Suicide
  { isbn: "9798875000898", rrp: 3000, est: 1920 }, // John Cuneo's Good Intentions
  { isbn: "9781595829313", rrp: 2499, est: 1599 }, // Blacksad: A Silent Hell
  { isbn: "9781534319127", rrp: 1699, est: 1087 }, // Head Lopper, Vol. 4: Head Lopper & the Quest for Mulgrid's Stair
  { isbn: "9781683966708", rrp: 2999, est: 1919 }, // Who Will Make the Pancakes: Five Stories
  { isbn: "9781681378466", rrp: 3495, est: 2237 }, // Blurry
  { isbn: "9781683965527", rrp: 3499, est: 2239 }, // Dog Biscuits
  { isbn: "9781770460614", rrp: 2395, est: 1533 }, // Gloriana
  { isbn: "9781770463646", rrp: 1295, est: 829 }, // The Handbook to Lazy Parenting
  { isbn: "9781560977841", rrp: 1999, est: 1279 }, // Maggie the Mechanic (Love and Rockets)
  { isbn: "9781606996102", rrp: 1699, est: 1087 }, // The Cavalier Mr. Thompson
  { isbn: "9781606995341", rrp: 1899, est: 1215 }, // Angelman: Fallen Angel
  { isbn: "9781681377865", rrp: 2995, est: 1917 }, // Pittsburgh
  { isbn: "9781683960652", rrp: 1999, est: 1279 }, // Zegas
  { isbn: "9780593701706", rrp: 3400, est: 2176 }, // Final Cut
  { isbn: "9780224097024", rrp: 3360, est: 2150 }, // The Bind
  { isbn: "9781683969273", rrp: 4499, est: 2879 }, // My Favorite Thing Is Monsters, Book Two
  { isbn: "9781338740264", rrp: 1299, est: 831 }, // Smile
  { isbn: "9781917355216", rrp: 1995, est: 1277 }, // The Witch's Egg
  { isbn: "9781913123192", rrp: 1999, est: 1279 }, // Nowhere Girl
  { isbn: "9781534321281", rrp: 1499, est: 959 }, // Clementine, Book One
  { isbn: "9781626722491", rrp: 2400, est: 1536 }, // Something New: Tales from a Makeshift Bride
  { isbn: "9781683960515", rrp: 2999, est: 1919 }, // House of Women
  { isbn: "9782492646195", rrp: 3500, est: 2240 }, // Hypnotic Midday Movie: The Art of Simon Hanselmann
  { isbn: "9781770463998", rrp: 2495, est: 1597 }, // Wendy, Master of Art
  { isbn: "9781593070984", rrp: 1295, est: 829 }, // The Collected Works of Tony Millionaire's Sock Monkey, Volumes 3 & 4
  { isbn: "9781683964476", rrp: 1999, est: 1279 }, // The Butchery
  { isbn: "9781974709939", rrp: 999, est: 639 }, // Chainsaw Man, Vol. 1
  { isbn: "9781770461666", rrp: 1995, est: 1277 }, // Earthling
  { isbn: "9781524888046", rrp: 2199, est: 1407 }, // The Calvin and Hobbes Portable Compendium, Books 3–4
  { isbn: "9781606997437", rrp: 2999, est: 1919 }, // Megahex
];
