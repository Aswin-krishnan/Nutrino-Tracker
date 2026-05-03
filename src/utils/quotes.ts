/**
 * Daily motivational quotes. Picked deterministically by day-of-year so the
 * same quote stays for the entire day — feels more meaningful than rotating
 * randomly each app open.
 */

export interface Quote {
  text: string;
  author: string;
}

const QUOTES: Quote[] = [
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'You don\'t have to be great to start, but you have to start to be great.', author: 'Zig Ziglar' },
  { text: 'Small steps every day.', author: 'Anonymous' },
  { text: 'The body achieves what the mind believes.', author: 'Napoleon Hill' },
  { text: 'You are what you eat, so don\'t be fast, cheap, easy, or fake.', author: 'Anonymous' },
  { text: 'Take care of your body. It\'s the only place you have to live.', author: 'Jim Rohn' },
  { text: 'Strive for progress, not perfection.', author: 'Anonymous' },
  { text: 'Rome wasn\'t built in a day, but they were laying bricks every hour.', author: 'James Clear' },
  { text: 'Motivation gets you started. Habit keeps you going.', author: 'Jim Rohn' },
  { text: 'Don\'t count the days. Make the days count.', author: 'Muhammad Ali' },
  { text: 'A goal without a plan is just a wish.', author: 'Antoine de Saint-Exupéry' },
  { text: 'You\'ll never always be motivated. You have to learn to be disciplined.', author: 'Anonymous' },
  { text: 'Eat to fuel your body, not to feed your emotions.', author: 'Anonymous' },
  { text: 'The only bad workout is the one that didn\'t happen.', author: 'Anonymous' },
  { text: 'Focus on consistency, not perfection.', author: 'Anonymous' },
  { text: 'A year from now you\'ll wish you had started today.', author: 'Karen Lamb' },
  { text: 'Every meal is a chance to nourish or punish your body.', author: 'Anonymous' },
  { text: 'You\'re one workout away from a good mood.', author: 'Anonymous' },
  { text: 'Your body hears everything your mind says.', author: 'Naomi Judd' },
  { text: 'The hardest lift of all is lifting your butt off the couch.', author: 'Anonymous' },
  { text: 'Sweat is just fat crying.', author: 'Anonymous' },
  { text: 'Don\'t wish for it. Work for it.', author: 'Anonymous' },
  { text: 'Hunger and impatience are temporary. Results are permanent.', author: 'Anonymous' },
  { text: 'Train insane or remain the same.', author: 'Anonymous' },
  { text: 'You can\'t out-train a bad diet.', author: 'Anonymous' },
  { text: 'Slow progress is still progress.', author: 'Anonymous' },
  { text: 'The pain you feel today is the strength you feel tomorrow.', author: 'Anonymous' },
  { text: 'A healthy outside starts from the inside.', author: 'Robert Urich' },
  { text: 'Excuses don\'t burn calories.', author: 'Anonymous' },
  { text: 'Be stronger than your strongest excuse.', author: 'Anonymous' },
  { text: 'When you feel like quitting, remember why you started.', author: 'Anonymous' },
];

export function getDailyQuote(date: Date = new Date()): Quote {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  return QUOTES[dayOfYear % QUOTES.length];
}
