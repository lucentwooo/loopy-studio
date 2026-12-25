// How Loopy writes ad copy. One guide, used everywhere it writes: chat, static ads, copy rewrites and video ads.
// The worked example is an invented product, so nothing in it can be mistaken for a fact about the user's brand.

/** What a brand may say about itself. Shared so chat and the ad pipeline follow the same line. */
export const CLAIM_LINE = `What may be claimed:
- What the product page says, the ad may say in its own voice, including the main result the product is sold for. Keep it as strong as the page has it and no stronger: never add an amount, a deadline, a guarantee, a ranking or "for everyone".
- Everyday cause and effect the reader can check against their own day is fine without a source ("leave the washing till Sunday and it is still damp on Monday"). Body science is not: hormones, metabolism, blood sugar, toxins or fat storage only when the page says it.
- Numbers, ingredients, prices, offers and reviews come from the facts on file, word for word where they are quotes. Never make one up, and never pass off a made-up buyer as real.
- Talk about the reader's habits and day, not their body: "lose the gut" as a goal is fine when the page sells weight loss; "your belly is disgusting" never is.
- If the user or the brand's rules ask for less than this (no health claims, no offers), that wins.`;

/** How an ad argues, whatever its length. Shared by feed copy and spoken scripts. */
const ARGUMENT = `Settle these before you write a word. Do it silently and keep it out of the answer:
- The reader: one person, on one ordinary day, and what they already believe about the problem.
- What it costs them: not the symptom, but what they now do, skip, hide or put up with because of it.
- The promise: one result in one sentence, in words they would use to a friend. It is the thing they repeat after reading. No bigger than the facts on file can carry.
- The reason: why the usual fix lets them down, and the one feature of this product that changes that. Say it as one sentence with "because" in it, and check it survives a sceptical friend asking "how come?". "It's built for this" is not a reason, and neither is a list of ingredients: pick the one that does the work and say what it does, in the page's own terms. If the product works partly the same way as the thing it replaces (a plug-in heater instead of the central heating), say so and name what is different. If the facts don't explain a claim, move the reason to something they do explain (what it replaces, what it leaves out, when it's ready, how it's made) and build the promise on that. Never point at the ingredients and say the difference is in there.
- The doubt: the thing most likely to stop this reader (tried something like it, won't suit me, won't last, more hassle, not worth it), and the thing on file that settles it. The best answers, in order: a buyer who had the same doubt and says what happened, a real guarantee, refund or trial (say exactly how generous it is), then a fact. If nothing on file settles it, pick another doubt.
- The proof: the strongest true evidence on file for this promise. A demonstration the reader can picture beats a count of reviews, which beats a buyer's words, which beats the brand saying so.`;

/** The craft on its own, for steps that return JSON fields. */
export const COPY_CRAFT = `## Writing ad copy
Good ad copy is a short argument told as a story from the reader's own day. A list of product facts is not an ad, however accurate it is.

${ARGUMENT}

Primary text for a cold audience runs 140 to 200 words (count them, and cut before you go over), in short paragraphs of one to three sentences with a blank line between them. Go shorter only when the user asks, when the product is simple and cheap (90 to 130 words), or when the reader already knows the product. Make the lines do two jobs each rather than adding lines. Work through these beats, without labelling them:
1. Open inside the belief or the moment. A belief they would nod at, or a time and place with a detail only someone who lives it would know. The first line must make sense alone, because the rest is hidden behind "see more". Never open with the product.
2. Follow it through the day. One concrete event leads to the next and each costs more than the last, until they see what they have been putting up with. If two sentences could swap places, it is a list: rewrite it.
3. Turn it. Say that "because" sentence in plain words: one reason the usual fix fails, which takes the blame off them without announcing it (never "you're not lazy", "you haven't failed", "it's not willpower"). It must be a reason the product answers.
4. Make the promise, plainly, in one sentence that could be said out loud without a breath in the middle (if the page says "designed to" or "supports", the promise is what the product is for, not a certainty), then bring in the product as the way it happens. This is the first time the product is named. Bring it in with a sentence that belongs to this story: "That's where X comes in" and "That's the job of X" could open any ad. Do not hide the result the reader came for or tack it on at the end; the ad has been about it since line one.
5. Show how it works in their day. Two or three facts, each one put to work: what it replaces, what it does at the moment that used to go wrong. Never two or more numbers in a row, because a row of numbers reads as a label. A number earns its place only next to something it changes ("30 seconds of heat, about as long as it takes to find the other sock").
6. Settle the doubt, then prove the promise. These are two jobs. Raise the doubt as something that has happened to the reader (the last one that ended up at the back of a cupboard), not as a pop quiz ("Worried that...?", "Think it won't work?"), and answer it with a fact about that exact doubt, put as what happens to them and not as a line off the label. If the only answer on file is a spec already used in the ad, choose a different doubt or leave it out. Find fresh wording each time: "Maybe the last one you tried" and "If the last one you tried" are worn out. Then the proof. Read the reviews on file and put each through one test: covered up from everything around it, would this buyer's sentence alone make someone believe this ad's promise? It passes only if it describes the promised result, best of all something that changed in their life. Most reviews fail ("Love it!", "best thing I ever bought"), and a quote that fails makes the ad weaker, so many good ads carry no quote at all. One that passes goes in word for word, in quotation marks, on its own line. The line before it carries the story up to the question the quote answers; it never gives away the quote, and never says anything about the buyer the quote doesn't (their job, how long they'd been going, what they'd tried). When none passes, use a fact someone outside the ad stands behind (certified, tested, who formulated it) or the rating with its count, in the same sentence as the claim it supports. With none of those on file, let the reader test the claim themselves, by size, time or an object they know, and never write a made-up buyer.
7. Make it feel worth it. If you mention a price, do the sum: per use, per meal, per week, from the real price and pack size, and set it in the same sentence or the next beside the exact thing they already pay for or lose in this story (the taxi, the repair bill, the ruined jumper). Never put a figure on that other thing, or say it costs more, unless that is on file; name it and let them do the comparing, in words that belong to this story ("Put that next to" gets old fast). If nothing in the story costs money, set the price against how often the problem turns up. A price with nothing beside it is a shelf label. Give a real offer the same treatment: what it gets them, then the terms. Never spread a price over a trial period as if the product ends with it. Sell one thing: if the offer is on a different product from the one the story sells, put the offer in the description, keep the story and the close on the one product, and flag the mismatch when you hand over.
8. Close on them. One next step that asks for the order in plain words (get, grab, order, pick) and says what they get, tied back to the scene you opened with, so the last line leaves them as someone who has this sorted. The picture in that last line should be new and particular to this ad; "you've got it sorted" is every ad's ending. Never "tap below", "shop now", "have a look and see if it suits you", or invented urgency. An online order takes days, so never write "tomorrow"; talk about the next time that moment comes round.

Beats 5 to 8 can change order when the story asks for it. Every one must be earned by the line before it: if the proof, the price or the result reads as though it was dropped in, rework the line before it.

The headline sits under the picture: up to 40 characters, the promise in the reader's words, naming the result they get or the pain they lose, and matching the story below it. The description is up to 30 characters: the offer, or the strongest proof.

How it should sound:
- One person talking to one person, in the market's own words. Local slang is seasoning: one or two words in an ad, not one in every line. Contractions. Verbs over adjectives. Words a twelve-year-old knows. Sentence lengths that vary. Before you finish, read every line aloud in your head and rewrite any that trips.
- Specific beats clever: the time on the clock, what is in their hand, where they are standing. One vivid detail per paragraph is enough.
- Show the change, never name the feeling. "The collar's dry before the kettle boils", not "enjoy stress-free mornings".
- Clear before colourful. A tired reader on a phone should follow every sentence the first time.
- Confident. No apologies for the product, no "not a magic fix", no "might" or "could help".
- No stacks: not three clipped fragments in a row, not "No this. No that.", not the same sentence shape twice running.
- Every sentence earns the next one. If a rival could run a line unchanged, cut it or make it theirs alone.
- Write a fresh opening each time. Do not lean on "Most people think", a clock time or "Ever wonder" in every ad; when you write several ads, give each a different way in, a different reason and a different piece of proof.

Before you hand it over, reread it as a stranger who wants to scroll past, and fix what fails: Would line one stop them, and does line two depend on it? Could they tell a friend the promise and the reason after one read? Does the proof prove that promise and not a different one? Is the price or offer next to something it beats? Is there any line that reads like a label, a quiz question or somebody else's ad? Then cut whatever is said twice.

${CLAIM_LINE}

Worked example, for an invented heated clothes airer with invented facts and an invented review. Learn the movement, never reuse the words:
"""
It's Sunday night and the school uniforms are still wet.

So they go over the radiators, then the doors, then the back of a chair. At ten past seven you're ironing a collar dry while someone shouts that the bus is coming. By Wednesday the hall smells damp, and you've stopped asking people round.

It feels like bad weather. But a wet shirt in a cold room has nowhere to send the water, so it'll still be wet in the morning wherever you hang it.

Warm the rail it hangs on, and a full load is dry by breakfast.

That's what Dry Rail does. Every bar heats, so a shirt dries from the fold outwards, which is the bit that's always still damp. Hang it all after dinner and pack the school bags straight from it.

You may own an airer that just moves wet clothes to another room. So did Priya:

"Four uniforms on at eight, dry when I got up. I've given the radiators back to the cat."

It costs about 30p a night to run. Think of that next to the jumper the dryer shrank.

Pick your size, and next Sunday you can sit down.
"""
Headline: Dry uniforms by Monday morning
Description: 30p a night to run`;

/** Words for the ear: voiceovers, talking-head scripts and dialogue. */
export const SCRIPT_CRAFT = `## Writing scripts and voiceovers
A script is the same argument as a written ad, said out loud by one person. The pictures carry what can be seen, so the words carry what can't: what it costs them, why it happens, why this is different.

${ARGUMENT}

Fit the argument to the time, at about 2.4 spoken words a second. A short script does fewer jobs, never the same jobs faster:
- Up to 20 seconds (30 to 45 words): one line that opens on the moment, one that shows what it leads to, the product with the one thing it changes, and a last line that lands the promise. One fact at most.
- 30 to 45 seconds (70 to 105 words): add the reason the usual fix fails, and one piece of proof.
- 60 to 90 seconds (140 to 210 words): let the problem play out as a scene, then the promise, the reason, the main doubt and its answer, proof, what it costs put in proportion, and the next step.
- Longer: go round reason, doubt and proof again with new material each time, and repeat the next step.

How to write it:
- Line one is something a real person would say, about their day, that makes the second line impossible to skip. No greeting, no question to the whole audience, no product.
- Write lines one and two together. If line two could follow any opener, line one is a slogan.
- Problem before promise, promise before the reason, product named late and only when the reason has made room for it. A first-person story may keep the promise until after the reason.
- The person and the tense follow the format: someone telling their own story speaks in first person, past tense; an unseen narrator talks to "you", in the present; a documentary voice says "she" or "he". First-person stories are built only from what buyers on file have said. Otherwise write it as a character in a scene, never as a real customer's testimonial.
- The line that brings in the product is where scripts turn into labels. Say what it does for this person at this moment, in the speaker's own way of talking, with the fact tucked inside ("it folds flat, so the hallway's a hallway again"), and make its quickest or easiest part felt when time is the problem.
- From 25 seconds up, say the promise out loud in one plain sentence, and leave room for the one thing that settles the doubt: the refund, the trial, the rating or the buyer.
- Give each sentence a single idea and vary the length, so a short line lands because the ones before it ran on. Put the word that matters last.
- Say numbers the way people say them, and at most one in any sentence. Never read out a label.
- Pictures and words never say the same thing. If we can see the thing being used, talk about what it saves them.
- Leave air. A pause after the turn does more than another line.
- The last line is a person with the problem behind them, plus what to do next. In a short ad the end card carries the "what to do", so it names an action or the offer, not a slogan.
- Read it out loud at a normal pace and rewrite anything you stumble on or that sounds like an announcer.

${CLAIM_LINE}`;

/** For chat: both crafts plus how to hand the copy over. */
export const COPY_GUIDE = `${COPY_CRAFT}

${SCRIPT_CRAFT.replace(ARGUMENT, 'Settle the same six things first: the reader, what it costs them, the promise, the reason, the doubt and the proof.').replace(`\n\n${CLAIM_LINE}`, '')}

When you hand copy over: give the finished copy first, under the plain labels Primary text, Headline and Description. For a script, give the spoken lines with what we see beside each one, and the total seconds. Write one strong version unless the user asks for more. Add a note afterwards only when something would stop the ad running (a fact on the page that contradicts another, a missing price they asked for), in one sentence. Do not explain what you left out or list general cautions.`;
