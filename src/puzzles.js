// Clues run hard to easy. Every fact was checked against these Wikipedia pages in December 2026:
// Indian Premier League; List of FIFA World Cup finals; List of Cricket World Cup finals;
// List of European Cup and UEFA Champions League finals; List of Premier League stadiums.
// (Capitals, locations and team colours in the last clue are general knowledge.)
// Clues use dated facts, not running totals, so later results don't make them wrong.
const p = (id, kind, answer, ...clues) => ({ id, kind, answer, clues });
const CN = 'Cricket, national team', IPL = 'Cricket, IPL team', FN = 'Football, national team', FC = 'Football, club';
export const puzzles = [
  p('kkr', IPL, 'Kolkata Knight Riders', 'Lost a final played in Dubai.', 'Won a final at the M. Chinnaswamy Stadium in Bengaluru.', 'Won the title in 2012 and again in 2014.', 'Beat Sunrisers Hyderabad in the 2024 final.', 'Plays home matches at Eden Gardens.'),
  p('uru', FN, 'Uruguay', 'Both of its World Cup final wins came against a neighbouring country.', 'Won a World Cup final in Rio de Janeiro.', 'Beat Argentina 4–2 in a World Cup final.', 'Hosted the 1930 final.', 'Its capital is Montevideo.'),
  p('nz', CN, 'New Zealand', 'Has lost a World Cup final in London and another in Melbourne.', 'Lost the 2015 World Cup final by 7 wickets.', 'Its 2019 World Cup final finished level on runs.', 'That 2019 final was lost to England on boundaries.', 'Its capital is Wellington.'),
  p('che', FC, 'Chelsea', 'Its ground opened in 1877.', 'Lost a Champions League final in Moscow.', 'Beat Bayern Munich in a final played in Munich.', 'Beat Manchester City in the 2021 Champions League final.', 'Plays at Stamford Bridge.'),
  p('rr', IPL, 'Rajasthan Royals', 'Won a final in Navi Mumbai.', 'Lost the 2022 final.', 'Beat Chennai Super Kings in a final.', 'Won the first IPL season, in 2008.', 'Based in Jaipur.'),
  p('cro', FN, 'Croatia', 'Its first World Cup final had six goals in it.', 'That final was played at the Luzhniki Stadium.', 'Lost a World Cup final to France.', 'Runner-up at the 2018 World Cup.', 'Its capital is Zagreb.'),
  p('sl', CN, 'Sri Lanka', 'Lost a World Cup final in Bridgetown.', 'Lost a World Cup final in Mumbai.', 'Won a World Cup final in Lahore.', 'Beat Australia in the 1996 World Cup final.', 'An island nation south-east of India.'),
  p('ajx', FC, 'Ajax', 'Lost a European final to Milan in 1969.', 'Beat Panathinaikos in a European Cup final.', 'Won three European Cups in a row, from 1971 to 1973.', 'Beat Milan 1–0 in the 1995 Champions League final.', 'Based in Amsterdam.'),
  p('gt', IPL, 'Gujarat Titans', 'Lost the 2023 final on its home ground.', 'Beat Rajasthan Royals in a final.', 'Lost the 2026 final.', 'Won the title in its first season, 2022.', 'Based in Ahmedabad.'),
  p('esp', FN, 'Spain', 'Its first World Cup final went to extra time and ended 1–0.', 'Won a World Cup final in Johannesburg.', 'Beat the Netherlands in a World Cup final.', 'Beat Argentina in the 2026 World Cup final.', 'Its capital is Madrid.'),
  p('pak', CN, 'Pakistan', 'Was bowled out for 132 in a World Cup final.', 'Won a World Cup final in Melbourne.', 'Beat England by 22 runs in a World Cup final.', 'Won the 1992 World Cup.', 'Lahore and Karachi are two of its biggest cities.'),
  p('avl', FC, 'Aston Villa', 'Its ground opened in 1897.', 'Won a European Cup final in Rotterdam.', 'Beat Bayern Munich 1–0 in a European Cup final.', 'Won the European Cup in 1982.', 'A Birmingham club that plays in claret and blue.'),
  p('srh', IPL, 'Sunrisers Hyderabad', 'Lost a final at the Wankhede Stadium.', 'Lost the 2024 final in Chennai.', 'Its first season was 2013.', 'Beat Royal Challengers Bangalore in the 2016 final.', 'Plays home matches at the Rajiv Gandhi Stadium.'),
  p('arg', FN, 'Argentina', 'Lost the first World Cup final.', 'Lost World Cup finals in both 1990 and 2014.', 'Won a World Cup final at the Estadio Azteca.', 'Beat France on penalties in the 2022 final.', 'Its capital is Buenos Aires.'),
  p('wi', CN, 'West Indies', 'Was bowled out for 140 in a World Cup final.', 'Played in the first three World Cup finals.', 'Lost the 1983 World Cup final to India.', 'Won the World Cup in 1975 and 1979.', 'Represents several Caribbean nations as one team.'),
  p('por', FC, 'Porto', 'Won a European Cup final in Vienna.', 'Beat Bayern Munich 2–1 in a European Cup final.', 'Won a Champions League final in Gelsenkirchen.', 'Beat Monaco 3–0 in the 2004 Champions League final.', 'A Portuguese club that plays in blue and white.'),
  p('rcb', IPL, 'Royal Challengers Bengaluru', 'Lost a final in Johannesburg.', 'Lost the 2016 final on its home ground.', 'Lost finals in 2009, 2011 and 2016.', 'Won the title in 2025 and again in 2026.', 'Plays home matches at the M. Chinnaswamy Stadium.'),
  p('ned', FN, 'Netherlands', 'Lost a World Cup final in Munich.', 'Lost World Cup finals to three different countries.', 'Lost two World Cup finals in a row, in 1974 and 1978.', 'Lost the 2010 World Cup final to Spain.', 'Known for playing in orange.'),
  p('bvb', FC, 'Borussia Dortmund', 'Won a European final in Munich.', 'Lost two European finals in London.', 'Beat Juventus 3–1 in a Champions League final.', 'Lost the 2013 final to Bayern Munich.', 'A German club that plays in black and yellow.'),
  p('dc', IPL, 'Delhi Capitals', 'Its first final was played outside India.', 'Lost a final to Mumbai Indians.', 'Runner-up in 2020.', 'Took its current name in 2019.', 'Plays home matches at the Arun Jaitley Stadium.'),
  p('eng', CN, 'England', 'Lost a World Cup final by 92 runs.', 'Lost World Cup finals in both 1987 and 1992.', 'Lost a World Cup final in Kolkata by 7 runs.', 'Won a World Cup final at Lord’s against New Zealand.', 'Won the 2019 World Cup.'),
  p('fra', FN, 'France', 'Lost a World Cup final in Berlin.', 'Won a World Cup final in Moscow.', 'Beat Brazil 3–0 in a World Cup final.', 'Won the World Cup in 1998 and 2018.', 'Its capital is Paris.'),
  p('nfo', FC, 'Nottingham Forest', 'Won a European Cup final in Munich.', 'Beat Malmö FF in a European Cup final.', 'Won a European Cup final in Madrid.', 'Won the European Cup two years running, in 1979 and 1980.', 'An English club that plays in red, named after its city and a forest.'),
  p('mi', IPL, 'Mumbai Indians', 'Lost the 2010 final.', 'Won a final in Dubai.', 'Won its first title at Eden Gardens.', 'Won the title in 2013, 2015, 2017, 2019 and 2020.', 'Plays home matches at the Wankhede Stadium.'),
  p('ita', FN, 'Italy', 'Won two World Cups in a row before 1940.', 'Won a World Cup final in Madrid.', 'Lost a World Cup final on penalties in California.', 'Beat France on penalties in the 2006 final.', 'Its capital is Rome.'),
  p('cel', FC, 'Celtic', 'Lost a European Cup final in Milan.', 'Beat Inter Milan in a European Cup final.', 'Won a European Cup final in Lisbon.', 'Won the European Cup in 1967.', 'A Glasgow club that plays in green and white hoops.'),
  p('ind', CN, 'India', 'Defended 183 in a World Cup final.', 'Lost a World Cup final in Johannesburg by 125 runs.', 'Won a World Cup final in Mumbai.', 'Won the World Cup in 1983 and 2011.', 'Its capital is New Delhi.'),
  p('inter', FC, 'Inter Milan', 'Won a European Cup final in its own city.', 'Won the European Cup in 1964 and 1965.', 'Beat Bayern Munich in the 2010 Champions League final.', 'Lost the 2025 Champions League final 5–0.', 'An Italian club that plays in blue and black.'),
  p('csk', IPL, 'Chennai Super Kings', 'Runner-up in the first season.', 'Lost finals in 2012, 2013, 2015 and 2019.', 'Won a final on its home ground in 2011.', 'Beat Gujarat Titans in the 2023 final.', 'Plays home matches at the M. A. Chidambaram Stadium.'),
  p('bra', FN, 'Brazil', 'Lost a World Cup final in its own country.', 'Won a World Cup final in Chile.', 'Won a World Cup final in Yokohama.', 'Beat Italy on penalties in the 1994 final.', 'Plays in yellow shirts and blue shorts.'),
  p('ars', FC, 'Arsenal', 'Left its old stadium in 2006.', 'Lost a Champions League final to Barcelona.', 'Lost the 2026 Champions League final on penalties.', 'Its former home was Highbury.', 'Plays at the Emirates Stadium.'),
  p('aus', CN, 'Australia', 'Lost the first World Cup final.', 'Won a World Cup final in Kolkata.', 'Won three World Cups in a row, from 1999 to 2007.', 'Beat India in the 2023 World Cup final.', 'Its capital is Canberra.'),
  p('pbks', IPL, 'Punjab Kings', 'Its first final was in Bengaluru.', 'Lost a final to Kolkata Knight Riders.', 'Runner-up in 2025.', 'Took its current name in 2021.', 'Once known as Kings XI.'),
  p('mci', FC, 'Manchester City', 'Left its old ground in 2003.', 'Lost a Champions League final in Porto.', 'Won a Champions League final in Istanbul.', 'Its former home was Maine Road.', 'Plays at the Etihad Stadium.'),
  p('psg', FC, 'Paris Saint-Germain', 'Lost a Champions League final in Lisbon.', 'Won a Champions League final 5–0.', 'Beat Arsenal on penalties in a final.', 'Won the Champions League in 2025 and 2026.', 'Plays in the French capital.'),
  p('tot', FC, 'Tottenham Hotspur', 'Played home matches at Wembley while a new stadium was built.', 'Lost a Champions League final in Madrid.', 'Lost the 2019 Champions League final to Liverpool.', 'Its former home was White Hart Lane.', 'A north London club that plays in white.'),
  p('eve', FC, 'Everton', 'Its old ground opened in 1892.', 'Moved to a new stadium in 2025.', 'Its former home was Goodison Park.', 'Now plays at the Hill Dickinson Stadium.', 'The blue half of Merseyside.'),
  p('liv', FC, 'Liverpool', 'Its ground opened in 1884.', 'Won a European Cup final in Rome in 1977.', 'Lost Champions League finals to Real Madrid in 2018 and 2022.', 'Beat Milan on penalties in Istanbul in 2005.', 'Plays at Anfield.'),
  p('rma', FC, 'Real Madrid', 'Lost European Cup finals in 1962, 1964 and 1981.', 'Won a European Cup final 7–3.', 'Won the first five European Cups.', 'Won the Champions League in 2016, 2017 and 2018.', 'Plays in white in the Spanish capital.'),
];
export const answers = [...new Set(puzzles.map(x => x.answer).concat(['Lucknow Super Giants', 'Germany', 'Bayern Munich', 'Barcelona', 'Juventus', 'Milan', 'Benfica', 'Manchester United', 'Newcastle United', 'Bangladesh', 'South Africa', 'Hungary', 'Sweden', 'Hamburger SV', 'Feyenoord', 'Atlético Madrid']))].sort((a, b) => a.localeCompare(b));
const EPOCH = Date.UTC(2026, 11, 28);
export const TZ = process.env.APP_TZ || 'Europe/Berlin';
export const localDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
export const number = day => Math.round((Date.parse(day + 'T00:00:00Z') - EPOCH) / 864e5) + 1;
export const forDay = day => puzzles[((number(day) - 1) % puzzles.length + puzzles.length) % puzzles.length];
