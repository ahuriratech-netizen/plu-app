/**
 * PLU leadership, support teams and national structure.
 * Source: https://plu.org.ug/leadership/, /support-teams/ and /national-structure/ (retrieved 14 December 2026).
 * Photos are copied from the same pages into public/leaders/ and resized for mobile.
 * Update this file when the website changes; do not add people who are not on the website.
 */
export type LeaderGroup = "top" | "regional" | "directors" | "committee" | "external";
export type Leader = { name: string; role: string; bio: string; photo: string; group: LeaderGroup };

export const LEADER_GROUPS: { id: LeaderGroup; title: string; description: string }[] = [
  { id: "top", title: "National leadership", description: "The Chairman, Vice Chairman and General Secretary." },
  { id: "regional", title: "Regional Vice Chairpersons", description: "Leading PLU work in Uganda's regions." },
  { id: "directors", title: "Directors", description: "Communications, legal affairs and mobilisation." },
  { id: "committee", title: "Central Committee", description: "Members who set national direction with the Chairman." },
  { id: "external", title: "External Affairs", description: "Diaspora engagement and international outreach." },
];

export const LEADERS: Leader[] = [
  { name: "Gen. Muhoozi Kainerugaba", role: "Chairman, Patriotic League of Uganda", group: "top", photo: "/leaders/gen-muhoozi-kainerugaba.jpg",
    bio: "As Chief of Defence Forces of the Uganda People's Defence Forces and Chairman of PLU, General Muhoozi Kainerugaba provides the movement with national leadership, discipline and a strong message of patriotic service. His public role places emphasis on mobilising Ugandans, especially young people, to take part in building the country's next phase of development." },
  { name: "Michael Nuwagira", role: "National Vice Chairman", group: "top", photo: "/leaders/michael-nuwagira.jpg",
    bio: "Michael Nuwagira serves as the National Vice Chairman, supporting the Chairman in providing political direction, national coordination and strategic oversight of the League. He plays a central role in strengthening mobilisation, promoting unity and cohesion across PLU’s leadership and membership, and expanding the League’s presence throughout the country. His work helps align regional, district and grassroots structures with PLU’s national vision, ensuring that leaders and members move together with discipline, clarity of purpose and a shared commitment to the League’s agenda." },
  { name: "Hon. Fadil Twalla", role: "General Secretary - MP Tingey County", group: "top", photo: "/leaders/hon-fadil-twalla.jpg",
    bio: "Fadil Twalla serves as General Secretary following the June 2026 changes in the PLU leadership structure. He provides overall leadership to the Secretariat, coordinates the League’s administrative and organisational affairs, and drives mobilisation across the country. His role includes strengthening teamwork and cohesion among leaders and members, harmonising national and district structures, and ensuring that PLU’s programmes are translated into coordinated action. He is also responsible for building a disciplined, responsive and well-organised Secretariat capable of supporting grassroots mobilisation, district-level planning, implementation, reporting and accountability." },
  { name: "Hon. Balaam Barugahara Ateenyi", role: "Regional Vice Chairperson, Western - Minister of Local Government", group: "regional", photo: "/leaders/hon-balaam-barugahara-ateenyi.jpg",
    bio: "Hon. Balaam Barugahara Ateenyi serves on the Central Committee and as Regional Vice Chairperson for the Western Region. Known for his work in entertainment, youth mobilisation and public service, he helps connect PLU's message to communities and young supporters." },
  { name: "Hon. Lillian Aber", role: "Regional Vice Chairperson, Northern-Women Representative Kitgum District", group: "regional", photo: "/leaders/hon-lillian-aber.jpg",
    bio: "Hon. Lillian Aber serves on the Central Committee and is Minister of State for Relief, Disaster Preparedness and Refugees. Her profile brings attention to inclusion, regional balance, women's leadership and dignified opportunity for young Ugandans." },
  { name: "Hon. Kiryowa Kiwanuka", role: "Regional Vice Chairperson, Buganda - Minister of Defence and Veteran Affairs", group: "regional", photo: "/leaders/hon-kiryowa-kiwanuka.jpg",
    bio: "Hon. Kiryowa Kiwanuka serves on the Central Committee and as Regional Vice Chairperson for Buganda Region. A senior legal practitioner and Minister of Defence and Veteran Affairs, he contributes legal depth, institutional experience and regional leadership." },
  { name: "Andrew Mwenda", role: "Director of Communications", group: "directors", photo: "/leaders/andrew-mwenda.jpg",
    bio: "Andrew Mwenda, Managing Director of The Independent, adds a strong policy and media perspective to the Central Committee. His background in journalism and public analysis helps inform discussion on governance, economics and Uganda's place in the region." },
  { name: "Edwin Karugire", role: "Director of Legal Affairs", group: "directors", photo: "/leaders/edwin-karugire.jpg",
    bio: "Edwin Karugire is a founding partner at K&K Advocates and serves as Director of Legal Affairs for PLU. His role supports the League with legal guidance, constitutional thinking and institutional advice as the organisation continues to grow." },
  { name: "Hon. Michael Mawanda", role: "Director of Mobilisation - MP Igara East", group: "directors", photo: "/leaders/hon-michael-mawanda.jpg",
    bio: "Hon. Michael Mawanda, Member of Parliament for Igara East, serves as Director of Mobilisation. His contribution to PLU is shaped by a practical focus on mobilisation, enterprise, employment and opportunities for young people and rural communities." },
  { name: "Owek. Henry Basaliza", role: "Deputy Director Mobilisation - Dep. Prime Minister, Tooro Kingdom/ Min. of Foreign Affairs and Inter-kingdom Relations", group: "directors", photo: "/leaders/henry-basaliza.jpg",
    bio: "Henry Basaliza is a Central Committee member with roots in the Rwenzori sub-region. He brings grassroots connections and a steady consensus-building approach that supports PLU's effort to broaden participation across communities." },
  { name: "Rt. Hon. Jacob Oboth-Oboth", role: "CEC Special Nominee to Parliament - Speaker of Parliament", group: "committee", photo: "/leaders/rt-hon-jacob-oboth-oboth.jpg",
    bio: "Rt. Hon. Jacob Oboth-Oboth serves as Speaker of the 12th Parliament of Uganda and sits on the PLU Central Committee. With long experience in Parliament and previous service in defence and veterans affairs, he strengthens the League's links to national institutions and Eastern Uganda." },
  { name: "Rt. Hon. Thomas Tayebwa", role: "Special Nominee to Parliament - Deputy Speaker of Parliament", group: "committee", photo: "/leaders/rt-hon-thomas-tayebwa.jpg",
    bio: "Rt. Hon. Thomas Tayebwa, Deputy Speaker of the 12th Parliament, is a member of the Central Committee. His role adds a parliamentary voice focused on youth empowerment, institutional reform and a development-minded economic outlook." },
  { name: "Hon. Dr. Jane Ruth Aceng", role: "Government Chief Whip", group: "committee", photo: "/leaders/hon-jane-ruth-aceng.jpg",
    bio: "Dr. Ruth Aceng is a distinguished Ugandan medical doctor, public health specialist, and politician dedicated to transforming Uganda’s healthcare system" },
  { name: "Hon. Sanjay Tanna", role: "Minister of Trade, Industry and Cooperatives", group: "committee", photo: "/leaders/hon-sanjay-tanna.jpg",
    bio: "Hon Sanjay Tanna’s name rings across many homesteads, businesses, political groupings and social circles, not because he is a business mogul, but most importantly because of his energy in mobilizing support for NRM Candidates and President Yoweri Kaguta Museveni." },
  { name: "Hussein Kashillingi", role: "Central Committee Member", group: "committee", photo: "/leaders/hussein-kashillingi.jpg",
    bio: "Hussein Kashillingi, Senior Presidential Advisor on Legal Matters and Vice President of the International Lawyers Network, serves on the Central Committee. He adds legal experience, institutional discipline and a results-focused approach to PLU's leadership team." },
  { name: "Alan Kasujja", role: "Central Committee Member", group: "committee", photo: "/leaders/alan-kasujja.jpg",
    bio: "Alan Kasujja, Executive Director of the Uganda Media Centre and internationally recognised broadcaster, serves on the Central Committee. His communications background supports PLU’s public messaging and its effort to tell Uganda’s story with clarity and confidence." },
  { name: "Hon. David Kabanda", role: "Central Committee Member - MP Kasambya County", group: "committee", photo: "/leaders/hon-david-kabanda.jpg",
    bio: "Hon. David Kabanda, Member of Parliament for Kasambya County and former PLU Secretary General, remains part of the Central Committee. He brings experience from the League's formative organisational work, along with legislative and legal insight useful to strategy and governance." },
  { name: "Kwame Ruyondo", role: "Central Committee Member", group: "committee", photo: "/leaders/kwame-ruyondo.jpg",
    bio: "Kwame Ruyondo serves as the Central Committee Representative for National Resistance Army (NRA) Historicals. In this role, he represents their perspectives within the committee and supports engagement between the historical community and PLU’s national leadership structures." },
  { name: "Hon. Kabbyanga Godfrey Baluku", role: "Central Committee Member", group: "committee", photo: "/leaders/hon-kabbyanga-godfrey-baluku.jpg",
    bio: "Hon. Godfrey Kabbyanga Baluku brings significant leadership and public service experience to the Patriotic League of Uganda. Having served as Mayor of Kasese Municipality before joining Uganda’s national cabinet, he developed extensive experience in local governance, community mobilisation and public administration." },
  { name: "Mr. Steven Rutasharara", role: "Commissioner for External Affairs", group: "external", photo: "/leaders/mr-steven-rutasharara.jpg",
    bio: "Mr. Steven Rutasharara is the Commissioner for External Affairs and External Mobilization for the Patriotic League of Uganda (PLU). In this role, he spearheads efforts to mobilize and unite Ugandans across the globe, serves as a liaison between PLU and its external stakeholders, and promotes awareness and understanding of government programmes and initiatives to promote ecominc growth." },
  { name: "Ronnie Kananura", role: "Deputy Commissioner for External Affairs", group: "external", photo: "/leaders/ronnie-kananura.jpg",
    bio: "Ronnie Kananura is the Deputy Commissioner for External Affairs at the Patriotic League of Uganda. His work focuses on strategic partnerships, international outreach, diaspora engagement and cross-border policy coordination." },
];

export const SUPPORT_TEAMS: { team: string; people: { name: string; role?: string }[] }[] = [
  { team: "Administration and Secretariat", people: [{ name: "Counsel Natamba Pascal", role: "Administrator" }, { name: "Mr. Simon Raymond Kadooli", role: "Administrator" }] },
  { team: "Communications and Media", people: [{ name: "Mr. Eric Muhangi", role: "Photographer" }, { name: "Mr. Frank Mwesigye" }] },
  { team: "Protocol", people: [{ name: "Mr. Mafaari N. Edson Ruheemba", role: "Head of Protocol" }] },
  { team: "Research, Monitoring and Evaluation", people: [{ name: "Hon. Richard Elimu", role: "Head" }] },
  { team: "Legal", people: [
    { name: "Mary Twesigomwe", role: "Head" },
    { name: "Nahabwe Linnard Remax", role: "Governance & Anti-corruption Referral Desk" },
    { name: "Ojakol Harriet", role: "Community Outreach & Case Follow-up Desk" },
    { name: "Rwandarugali Phiona", role: "Legal Services & Alternative Dispute Resolution Desk" },
    { name: "Bajurizi Edith Isingoma", role: "Business Advisory Desk" },
  ] },
];

/** Committee positions at each level, from the national-structure page. */
export const STRUCTURE: { level: string; positions: number }[] = [
  { level: "Central Committee", positions: 17 },
  { level: "Regional Committees", positions: 160 },
  { level: "District Committees", positions: 1168 },
  { level: "Sub-county Committees", positions: 17552 },
  { level: "Parish Committees", positions: 85736 },
  { level: "Village Committees", positions: 569735 },
];
