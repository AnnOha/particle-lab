// The first 36 elements: symbol, name, most common isotope (protons + neutrons), size in picometres, and where you meet it.
const T = `H|Hydrogen|1|31|Most of the Sun is hydrogen. It is also in every drop of water.
He|Helium|4|28|Lifts party balloons and cools the magnets at CERN.
Li|Lithium|7|128|The metal inside phone and car batteries.
Be|Beryllium|9|96|Particles and X-rays pass through it easily, so CERN uses it for beam pipes.
B|Boron|11|84|Makes oven glass that does not crack when heated.
C|Carbon|12|76|Diamond, pencil lead and every living thing are built on it.
N|Nitrogen|14|71|Makes up 78% of the air you breathe.
O|Oxygen|16|66|You breathe it, and fire needs it.
F|Fluorine|19|57|Part of toothpaste and non-stick pans.
Ne|Neon|20|58|Glows red-orange in shop signs.
Na|Sodium|23|166|Half of table salt. The other half is chlorine.
Mg|Magnesium|24|141|Sits at the centre of the green molecule in leaves.
Al|Aluminium|27|121|Light metal for planes, cans and foil.
Si|Silicon|28|111|Computer chips and sand are both made with it.
P|Phosphorus|31|107|Part of your DNA and of the tips on matchboxes.
S|Sulfur|32|105|Yellow, found near volcanoes, and smelly in rotten eggs.
Cl|Chlorine|35|102|Keeps swimming pools clean.
Ar|Argon|40|106|Fills old light bulbs because it reacts with almost nothing.
K|Potassium|39|203|Your nerves use it. Bananas contain it.
Ca|Calcium|40|176|Makes bones, teeth, shells and chalk hard.
Sc|Scandium|45|170|Makes light, strong metal for bicycle frames.
Ti|Titanium|48|160|Strong and light. Used in planes and artificial hips.
V|Vanadium|51|153|Makes steel tools tougher.
Cr|Chromium|52|139|The mirror shine on taps and car parts.
Mn|Manganese|55|139|Inside many batteries and most steel.
Fe|Iron|56|132|Carries oxygen in your blood and fills the core of the Earth.
Co|Cobalt|59|126|Gives blue glass its colour.
Ni|Nickel|58|124|In coins and stainless steel.
Cu|Copper|63|132|The metal inside electric cables.
Zn|Zinc|64|122|Protects steel from rust.
Ga|Gallium|69|122|A metal that melts in your hand. Used in LEDs.
Ge|Germanium|74|120|The first transistors were made from it.
As|Arsenic|75|119|A famous poison, and a useful part of fast chips.
Se|Selenium|80|120|Your body needs a tiny amount of it.
Br|Bromine|79|120|One of only two elements that are liquid at room temperature.
Kr|Krypton|84|116|A gas used in camera flashes and some lasers.`;

export const ELEMENTS = T.split('\n').map((line, i) => {
  const [symbol, name, a, pm, use] = line.split('|');
  return { Z: i + 1, symbol, name, A: +a, N: +a - i - 1, pm: +pm, use };
});
export const element = (Z) => ELEMENTS[Z - 1];

// Column 1 to 18 and row 1 to 4 in the periodic table.
export function tablePlace(Z) {
  if (Z === 1) return [1, 1];
  if (Z === 2) return [18, 1];
  if (Z <= 18) { const [row, i] = Z <= 10 ? [2, Z - 3] : [3, Z - 11]; return [i < 2 ? i + 1 : i + 11, row]; }
  return [Z - 18, 4];
}
