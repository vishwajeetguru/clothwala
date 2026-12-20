import {publicAsset} from './public-asset';
// Fictional editorial examples, not testimonials or verified purchases.
export interface ReviewNote {
  id: string;
  author: string;
  size: string;
  rating: number;
  fit: string;
  title: string;
  note: string;
  productIndex: number;
  samplePhoto?: string;
  heightInches: number;
  pairedWith?: string;
}
type Seed = [author: string, size: string, rating: number, fit: string, title: string, note: string, productIndex?: number];
const seeds: Seed[][] = [
  [
    ['Nora', 'M', 5, 'True to size', 'Room through the sleeves', 'The cable knit sits close at the shoulder, then leaves room at the elbow. The hem is easy to walk in.'],
    ['Cleo', 'S', 4, 'Relaxed fit', 'A softer silhouette', 'I preferred the smaller size for a cleaner waist. The wider sleeves still leave space for a tee underneath.'],
    ['Imani', 'L', 5, 'True to size', 'Layers without bulk', 'A light underlayer fits under the ribbed cuffs without bunching. The knit falls fairly straight off the hip.'],
    ['Mara', '39', 4, 'True to size', 'Stable block heel', 'The heel gives the taller boot a stable feel. Thicker socks made the opening feel snugger.', 1],
    ['Tess', 'ONE SIZE', 4, 'Stretch fit', 'Deep folded cuff', 'The cuff can be rolled to sit higher. Unrolled, it comes down over the ears.', 2],
  ],
  [
    ['Iris', 'M', 5, 'True to size', 'Clean at the shoulder', 'The shoulder holds its line without feeling rigid. A fine knit sits underneath without pulling at the buttons.'],
    ['Nadiya', 'L', 4, 'Relaxed fit', 'Good over layers', 'The larger size works best when worn over a substantial sweater. With a light shirt, the body feels deliberately roomy.'],
    ['Alba', 'S', 5, 'True to size', 'Fluid trouser leg', 'The wide leg keeps a clear crease and moves freely. A flatter shoe may need a slightly shorter hem.', 1],
    ['Mei', '38', 4, 'Close fit', 'Neat at the toe', 'The outline is square without looking wide. The opening felt close over a thick sock.', 2],
    ['Rhea', 'XL', 4, 'True to size', 'Check sleeve length', 'There is useful ease in the body. I would check the sleeve length first if choosing the jacket for a petite frame.'],
  ],
  [
    ['Ananya K.', 'M', 5, 'True to size', 'The poplin holds its shape.', 'The crisp cotton holds its volume without feeling stiff. It fit true to size through the shoulder and looks closest to the runway piece with the slim leather belt.'],
    ['Meera K.', 'S', 5, 'True to size', 'The sleeves stay airy.', 'Sizing down gives a cleaner top line without losing the balloon sleeve. The cuff still sits comfortably above the wrist.'],
    ['Aisha R.', 'M', 5, 'True to size', 'The belt defines the waist.', 'A slim belt makes the waist more defined. Unbelted, there is enough ease to wear it over a slip.'],
    ['Pooja V.', 'M', 4, 'True to size', 'A crisp hem in motion.', 'The hem keeps its shape on a short walk and has space for a longer stride. The fabric reads brighter in daylight.'],
    ['Kavya S.', 'S', 5, 'True to size', 'Relaxed across the back.', 'The back stays comfortable when I reach forward. The fullest part of the sleeve sits below the shoulder, not on it.'],
    ['Noor', 'XS', 5, 'True to size', 'A long line on petite frames', 'The smallest size gives a neat shoulder, but it still wears long. A narrow belt helps lift the hem slightly.'],
    ['Della', 'S', 4, 'Close fit', 'The cuff is the fitting point', 'The body is forgiving; the cuff is more fitted. I would measure the wrist before selecting size if wearing it closed.'],
    ['Inez', 'M', 5, 'True to size', 'Good across the hips', 'The straight skirt skims the hip lightly rather than gripping. It hangs evenly after sitting.'],
    ['Lea', 'L', 5, 'Relaxed fit', 'Belt changes the drape', 'Without the belt, the dress feels almost like a long shirt. A loose half-notch gathers it without turning the sleeve bulky.'],
    ['Mina', 'M', 5, 'True to size', 'Check the white in daylight', 'The white reads warm indoors and cooler by a large window. A tonal slip is a useful pairing if you prefer more coverage.'],
    ['Sora', 'S', 5, 'True to size', 'Sleeve sits above the hand', 'The sleeve has much more volume than a classic shirt, but the narrower finish keeps it out of the way during movement.'],
    ['Nell', 'L', 5, 'True to size', 'Room for a light layer', 'I would wear a light cami or slip underneath. A thicker knit takes up too much space at the cuff.'],
    ['Asha', 'XL', 5, 'True to size', 'Neat button line', 'The front lies cleanly when standing and the back keeps its ease. I prefer leaving the final button open for a longer stride.'],
    ['Vera', 'M', 4, 'Relaxed fit', 'A useful travel shape', 'It still feels roomy after sitting for a while. Expect the crisp fabric to crease rather than fall like jersey.'],
    ['Juno', 'ONE SIZE', 5, 'Adjustable', 'Makes the waist more defined', 'The slim belt adds a clear line without taking up much of the shirt dress. I preferred a looser setting with the placket closed.', 1],
    ['Eva', 'ONE SIZE', 4, 'Adjustable', 'Better over light layers', 'The belt works well over the dress on its own. Allow more room if adding a heavier layer underneath.', 1],
    ['Liv', '38', 4, 'Close fit', 'Check the Mary Jane strap', 'The flat is neat through the heel. The strap is the first point I would check if wearing it with thicker socks.', 2],
    ['Aya', '40', 5, 'True to size', 'A quiet finish with the dress', 'The low heel keeps the lines simple. It gives the long shirt-dress hem more room to move than a tall heel would.', 2],
  ],
  [
    ['Lyra', 'M', 5, 'Relaxed fit', 'Room for a fine knit', 'The cape has ease through the body without losing its broad shoulder. A light turtleneck keeps the collar clean.'],
    ['Uma', 'S', 4, 'True to size', 'Watch the shoulder point', 'The sleeve opening gives plenty of room. The edge of the shoulder is the best fitting reference.'],
    ['Ines', 'L', 5, 'True to size', 'A long, clean trouser line', 'The pleats lie flat in front and open gently while walking. Check the hem with the shoes you intend to wear.', 1],
    ['Ari', '39', 4, 'Close fit', 'A close ankle', 'The ankle shaft is cut fairly neatly. Thin tights leave more comfortable room than heavy socks.', 2],
    ['Etta', 'XL', 4, 'Relaxed fit', 'Volume works best unbuttoned', 'The larger cape gives room over thick layers. Leaving it open keeps the shoulder from feeling too broad.'],
  ],
  [
    ['Mali', 'M', 5, 'True to size', 'Soft at the sleeve', 'The short cardigan lands near the waist and leaves gentle room through the sleeve. It pairs well with a higher waistband.'],
    ['Kira', 'S', 4, 'Close fit', 'Best over something light', 'The knit is intentionally cropped; a thin cami keeps the shoulder line cleaner than a thicker base layer.'],
    ['Faye', 'L', 5, 'True to size', 'Skirt moves with a stride', 'The bias cut skims before loosening at the hem. It moves freely without needing much additional volume.', 1],
    ['Tara', '37', 4, 'Close fit', 'A precise pointed toe', 'The pointed front looks neat, but the opening is snugger than a round-toe flat.', 2],
    ['Nila', 'XL', 4, 'Relaxed fit', 'A roomier cropped knit', 'The body feels easier at the larger size but keeps the same cropped character. Pair it with a skirt that sits high.'],
  ],
  [
    ['Mira', 'M', 5, 'True to size', 'Space through the elbows', 'The jacket holds its shape at the shoulder with room to bend the elbow. It does not need an oversized fit to layer.'],
    ['Veda', 'L', 5, 'Relaxed fit', 'Good as an outer layer', 'The larger fit leaves space for a full sweater. Leave some ease at the cuff if layering over a long sleeve.'],
    ['Nia', 'S', 4, 'True to size', 'A softer corduroy leg', 'The leg stays wide without feeling bulky at the waist. The rib catches the light differently when moving.', 1],
    ['Pia', '40', 4, 'Close fit', 'Firm at the instep', 'The top of the loafer feels more structured than the heel. Thin socks give it a cleaner, easier fit.', 2],
    ['Sia', 'M', 4, 'True to size', 'Collar stays low', 'Unfastened, the collar sits clear of the neck. A heavy scarf changes the shape of the collar noticeably.'],
  ],
  [
    ['Amina', 'M', 5, 'True to size', 'Neat funnel neck', 'The neck sits up without reaching the chin. The knit tucks smoothly into the skirt.'],
    ['Elsie', 'S', 4, 'Close fit', 'A clean underlayer', 'The small feels sleek under a coat, but a looser size would suit anyone who prefers extra room through the torso.'],
    ['Rose', 'L', 5, 'True to size', 'Pleats stay in motion', 'The asymmetric hem opens when walking and settles softly at rest. Check the shortest side when judging the length.', 1],
    ['Ada', '38', 4, 'True to size', 'Low, flexible profile', 'The flat offers a much softer line than a heeled shoe. The toe has a neat rather than broad profile.', 2],
    ['Nila', 'XL', 4, 'Relaxed fit', 'A softer shoulder line', 'Going up a size softens the silhouette. The higher neck remains the most fitted part of the knit.'],
  ],
  [
    ['Lina', 'M', 5, 'True to size', 'Generous collar, quiet body', 'The collar is broad, but the coat hangs fairly straight. There is space for a thin knit without making it feel oversized.'],
    ['Maya', 'L', 4, 'Relaxed fit', 'Room for thicker layers', 'The larger size works over a heavy knit. The coat sleeve still looks long on a shorter arm.'],
    ['Rina', 'S', 5, 'Close fit', 'A light second layer', 'The ribbed knit tucks down cleanly under the coat. The close roll neck feels warmer without extra bulk.', 1],
    ['Dana', '39', 4, 'True to size', 'Secure when strap is set', 'The slingback needs a snug strap position. The pointed front remains visually light under the substantial coat.', 2],
    ['Kaya', 'XL', 5, 'True to size', 'Easy fastening', 'The front closes without pulling through the back. A thin inner layer keeps the collar and fastenings easy to move in.'],
  ],
];

export function reviewsFor(lookIndex: number): readonly ReviewNote[] {
  return notes[lookIndex] ?? [];
}
export function reviewCount(lookIndex: number) {
  return reviewsFor(lookIndex).length;
}

const notes = seeds.map((group, lookIndex) => group.map(([author, size, rating, fit, title, note, productIndex = 0], index) => ({
  id: `review-${lookIndex + 1}-${index + 1}`,
  author, size, rating, fit, title, note, productIndex,
  heightInches: (lookIndex === 2 ? [66,65,67,68,64,63,65,69,68,66,65,68,69,67,64,65,66,67] : [66,64,69,65,67])[index],
  pairedWith: lookIndex === 2 && (index === 0 || index === 2 || index === 8) ? 'Slim Leather Belt' : undefined,
  samplePhoto: lookIndex === 2 && index < 5 ? publicAsset(`media/reviews/chalk-0${index + 1}.webp`) : undefined,
})));
