// A marker identifies an album session. The Spotify ID opens that record via a
// representative track; it does not place this individual performance there.
// Coordinates are approximate city centres. Discogs release links refer only
// to explicit "Recorded" credits in sleeve-notes.json, never to release country.
var wikiRecordingPlaces = [
  ["1WT11QmhZutciEv1NsHt1R","Washington, DC","United States",-77.04,38.91,"Sessions at House Studios","https://www.discogs.com/release/7568442"],
  ["2w3ScXudq4aD3K5HFO5xvx","Los Angeles","United States",-118.24,34.05,"Sessions at Record Plant and Wally Heider Recording Studio","https://www.discogs.com/release/503889"],
  ["2w3ScXudq4aD3K5HFO5xvx","Sausalito","United States",-122.49,37.86,"Sessions at Record Plant","https://www.discogs.com/release/503889"],
  ["6S5vGVyWqxCXkBwrF32wHJ","Englewood Cliffs","United States",-73.95,40.88,"Recorded at Van Gelder Studio","https://www.discogs.com/release/28940779"],
  ["5iHZPMtBg8IpmexpVZ38FL","Los Angeles","United States",-118.24,34.05,"Recorded at Record Plant","https://www.discogs.com/release/35089718"],
  ["6ayWyHIyAUboDbQaspKTQD","Minsk","Belarus",27.56,53.9,"Sessions at Studio 42","https://www.discogs.com/release/24951277"],
  ["27CtoPCCBOFuvmphbHUC7W","London","United Kingdom",-0.13,51.51,"Sessions at Red Bull Studios","https://www.discogs.com/release/19420858"],
  ["5LLa7Xb6xfRVpRXgjyevvM","Brooklyn","United States",-73.99,40.69,"Sessions at St Paul’s Episcopal Church","https://www.discogs.com/release/29031520"],
  ["5LLa7Xb6xfRVpRXgjyevvM","Clarksboro","United States",-75.22,39.8,"Sessions at the New Jerusalem Recreational Room","https://www.discogs.com/release/29031520"],
  ["7sQ9eys8uVNrCsPyzYlDgG","Los Angeles","United States",-118.24,34.05,"Sessions at Record Plant","https://www.discogs.com/release/1725651"],
  ["28aFkLpKN47UqrWbYBRmWK","Sausalito","United States",-122.49,37.86,"Sessions at Record Plant","https://www.discogs.com/release/5902516"],
  ["7x6nWI6V1XS9yUsIBHMZZm","Rio de Janeiro","Brazil",-43.17,-22.91,"Sessions at Valle Studios","https://www.discogs.com/release/13783740"],
  ["5hRYLrELCDHJ7a0oRYsSP8","New York","United States",-74.01,40.71,"Sessions at Battery Studios","https://www.discogs.com/release/9401499"],
  ["1fs6jfw4daGEu61bKwW3ml","Rio de Janeiro","Brazil",-43.17,-22.91,"Sessions at RCA Studios","https://www.discogs.com/release/13207696"],
  ["7ty2Ql1Tt8FD87rvwenHTH","Johannesburg","South Africa",28.05,-26.2,"Recorded at Manley van Niekerk Studios","https://www.discogs.com/release/23481923"],
  ["0cr5hx2QaBnVDnMC16m2WT","Lagos","Nigeria",3.38,6.52,"Compilation includes recordings from Decca and EMI studios","https://www.discogs.com/release/9425519"],
  ["5qTv4hfZ11dZfdKpWMlPHA","Melbourne","Australia",144.96,-37.81,"Compilation sessions at Grove Studios","https://www.discogs.com/release/13909511"],

  // Studio locations checked against the studios’ own listings.
  // https://www.castlesound.co.uk/ · https://powerstation.nyc/ · https://electricladystudios.com/contact/
  ["3BnwmZWl2vW4bWTSCebq1n","Pencaitland","United Kingdom",-2.9,55.91,"Recorded at Castlesound Studios","https://www.discogs.com/release/12577820"],
  ["3nP9Az1Pu51n0przqaVS0h","New York","United States",-74.01,40.71,"Recorded at Power Station","https://www.discogs.com/release/496781"],
  ["2rmZBFkpLjHOFCj8AP2d7U","New York","United States",-74.01,40.71,"Recorded at Power Station","https://www.discogs.com/release/100002"],
  ["1Tf75KLOTg4wAjyD4eOVrf","New York","United States",-74.01,40.71,"Sessions at Power Station","https://www.discogs.com/release/94532"],
  ["6FTBZdL2sXXUSBXMwrQTut","New York","United States",-74.01,40.71,"Recorded at Electric Lady Studios","https://www.discogs.com/release/7427994"],
  ["4NJxaO2r7TYl2WC2XJRpP3","New York","United States",-74.01,40.71,"Sessions at Electric Lady Studios","https://www.discogs.com/release/2253743"],
  // https://hummstudios.co.uk/ · https://www.postelectricstudio.com/
  ["15tWZWlT2RimzWFa0pgMM7","Bristol","United Kingdom",-2.59,51.45,"Recorded at Humm Studios","https://www.discogs.com/release/37525128"],
  ["6zyTWzEBtLzhcAfAhEST0L","Edinburgh","United Kingdom",-3.19,55.95,"Sessions at Post Electric Studio","https://www.discogs.com/release/15564568"],
  // https://capsulerecords.co.uk/products/the-fish-factory-sessions
  ["6zyTWzEBtLzhcAfAhEST0L","London","United Kingdom",-0.13,51.51,"Sessions at Fish Factory Studio","https://www.discogs.com/release/15564568"],
  ["5qX8bL5bbzFKKyys7ZUcQJ","London","United Kingdom",-0.13,51.51,"Recorded at Fish Factory Studio","https://www.discogs.com/release/30421574"],
  ["0YJB3Kj68FJCvSGvsUXOFQ","London","United Kingdom",-0.13,51.51,"Recorded at Fish Factory Studio","https://www.discogs.com/release/31355569"],
  ["25LQbXt0U8tNrMoeL54WRq","London","United Kingdom",-0.13,51.51,"Compilation sessions at Fish Factory Studio","https://www.discogs.com/release/11427555"],

  // Corroborating record credits for sessions in multiple cities.
  ["5mVNAL01dr6qjEWqwIMmmo","Los Angeles","United States",-118.24,34.05,"Sessions at Sargent Recorders","https://www.allmusic.com/album/promises-mw0003479180"],
  ["5mVNAL01dr6qjEWqwIMmmo","London","United Kingdom",-0.13,51.51,"Sessions at AIR Studios","https://www.allmusic.com/album/promises-mw0003479180"],
  ["29YzgCf2tv0dj8jSHMZxRA","São Paulo","Brazil",-46.63,-23.55,"Sessions at Estúdio Cosmo","https://sessa.bandcamp.com/album/pequena-vertigem-de-amor"],
  ["29YzgCf2tv0dj8jSHMZxRA","Brooklyn","United States",-73.99,40.69,"String sessions at Gary’s Electric Studio","https://sessa.bandcamp.com/album/pequena-vertigem-de-amor"],
  ["0llJvf7Y3vXIbsoUfAIvJR","Auckland","New Zealand",174.76,-36.85,"Sessions at the Audio Foundation","https://thecirclingsun.bandcamp.com/album/orbits"]
];
