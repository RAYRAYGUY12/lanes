// Ray's wall quotes, shown under the header on the dashboard. One per line, with who said it after a bar.
// Nicknames of people Ray knows are left out, because this file is public.
export const QUOTES = `The limits of my language mean the limits of my world.|Ludwig Wittgenstein
If you gaze long into an abyss, the abyss also gazes into you.|Friedrich Nietzsche
Life can only be understood backwards; but it must be lived forwards.|Søren Kierkegaard
All of man’s unhappiness comes from one thing: not knowing how to stay quietly in a room.|Blaise Pascal
Men are disturbed not by things, but by the views which they take of them.|Epictetus
Man is condemned to be free.|Jean-Paul Sartre
When we are no longer able to change a situation, we are challenged to change ourselves.|Viktor Frankl
Anxiety is the dizziness of freedom.|Søren Kierkegaard
Where your fear is, there your task is.|Carl Jung
Break into a new identity.
If it’s not a hell yes, it’s a no.
You are not your mind.
Pour gasoline on that fire.
What stands in the way becomes the way.|Marcus Aurelius
Rowers do more before 8 a.m. than most people do all day.|A rowing saying
He who has a why to live can bear almost any how.|Friedrich Nietzsche
We suffer more often in imagination than in reality.|Seneca
Hard choices, easy life. Easy choices, hard life.|Jerzy Gregorek
Do the hard thing first.
Anyone who sees me in a boat has my permission to shoot me.|Steve Redgrave
Someday, it’s going to be the last time.
We treat later like a savings account.
It is not that we have a short time to live, but that we waste much of it.|Seneca
One must imagine Sisyphus happy.|Albert Camus
I skate to where the puck is going to be, not where it has been.|Wayne Gretzky
The curse of discipline is every day looks the same. The curse of indiscipline is that every year looks the same.
Doing hard things makes you better.
Good!|Jocko
You thought that the grass was greener on the other side, well now yo shoes muddy.
I wish I could tell you it gets better. But it doesn’t get better. You get better.
This too shall pass.
What will be will be.
Sometimes you have to turn off ball cam to focus on your own car.
Calma calma.
Why give up when you can keep on pushing.
The past is the past. The future is TBD.
Today could be it. Is that ok?
You need an impossible goal.
Can’t change it.
Everything is more beautiful because we are doomed. You will never be lovelier than you are now. We will never be here again.
You can do more.
That’s done.
The only man who ever beat you offers you a rematch every morning. Take it.
A man afraid of looking foolish will look back and realize fear made a fool of him anyway.
Don’t get outworked.
Passion = how much will I suffer for this?
One day after another can change your whole life.
That which I resist, persists. That which I embrace, dissolves.
You vs you. But also you and you only.
I’d rather go 0 in 30 than 0 in 9.
Mind / Body
Outwork your self doubt.`.split('\n').map(line => line.split('|'));

/** Picks the next quote. seen lists the ones already shown, newest first. The one on screen can't come up; the others you just saw can, but the chance starts tiny and grows back with every click. */
export function nextQuote(seen, n = QUOTES.length, random = Math.random) {
  const odds = Array.from({ length: n }, (_, i) => { const ago = seen.indexOf(i); return ago < 0 ? 1 : ago / n; });
  let x = random() * odds.reduce((a, b) => a + b, 0);
  return odds.findIndex(o => (x -= o) < 0);
}
