import { items, type Item } from "../../game/rally/items";

const shapes: Record<Item, string> = {
  Pearl: "M24 4A20 20 0 1 1 23.99 4M30 8L33 13L39 14L33 17L30 22L28 17L22 14L28 13Z",
  Fizz: "M21 13C-2 7 0 45 24 43C48 45 50 7 27 13Q27 4 40 6Q31 17 21 13Z",
  Honey: "M12 13H36L39 23V34Q38 42 24 42T9 34V23Z M9 7H39V14H9Z",
  Hive: "M8 29Q5 23 11 19Q9 13 16 11Q24 1 32 11Q39 13 37 19Q43 23 40 29Q46 41 24 42Q2 41 8 29ZM11 19H37M8 29H40",
  Puff: "M14 39C-1 39 1 21 10 21C7 3 33 1 34 17C48 15 49 39 34 39Z",
  Acorn: "M10 18Q7 37 24 43Q41 36 38 18ZM6 19Q9 7 21 8L23 3L28 4L27 8Q40 7 42 19Z",
  Oak: "M20 41V34Q2 36 5 22Q2 10 15 11Q24 -4 33 11Q48 10 42 23Q46 36 28 34V41Z",
  Wisp: "M25 4Q44 20 41 31Q39 44 23 42Q1 41 9 20L16 24Q14 11 25 4Z",
  Choir: "M15 13L40 5V31C40 42 23 41 25 32Q26 25 35 27V15L20 19V36C18 48 1 43 5 33Q7 28 15 30Z",
  Crown: "M9 38L4 12L17 21L24 5L31 21L44 12L39 38ZM10 33H38",
  Peony: "M24 12C29 -5 46 9 35 18C52 17 44 40 31 33C33 48 13 46 16 33C-1 39 -2 17 12 18C2 3 20 -2 24 12Z",
  Peach: "M24 15C6 4 -3 31 24 42C50 32 43 6 24 15Q23 3 38 5Q34 15 24 15Z",
  Basket: "M12 22Q24 -6 36 22H44L38 41H10L4 22ZM14 22H34Q24 7 14 22Z",
  Nectar: "M17 5H31V12H29V18C48 28 39 43 24 43C9 43 0 28 19 18V12H17ZM18 12H30",
  Kite: "M24 4L43 19L24 37L5 19ZM24 37Q43 35 38 44M5 19H43M24 4V19",
  Pollen: "M8 28L20 24L4 16L15 13L13 4L24 15L34 4V15L44 13L35 23L44 31L34 32L32 43L22 35L9 41Z",
  Frost: "M24 4L30 14L41 13L36 24L42 34L30 33L24 44L18 33L6 34L12 24L7 13L18 14Z",
  Aurora: "M24 4Q30 11 42 10Q44 32 24 44Q4 32 6 10Q18 11 24 4Z",
  Ember: "M24 3Q35 10 33 21L40 15C55 48 0 52 8 24L14 12L18 22Q26 16 24 3Z",
  Maple: "M22 43V35L4 25L10 23L8 13L18 19L24 4L30 19L40 13L38 23L44 25L26 35V43Z",
  Bud: "M24 43Q5 41 9 21L17 22Q13 7 3 6Q19 3 24 16Q26 3 43 6Q32 9 31 22L39 21Q43 41 24 43Z",
  Shellbell: "M5 34Q11 30 11 19Q11 11 20 10Q24 0 28 10Q37 11 37 19Q37 30 43 34ZM18 35Q24 48 30 35Z",
  Picnic: "M7 14H41V42H7ZM4 13H44V21H4ZM24 14C-2 8 17 -5 24 14C31 -5 50 8 24 14Z",
  Dew: "M24 3C20 11 7 20 8 29C9 48 39 48 40 29C41 20 28 11 24 3Z",
  Spring: "M5 17L24 4L43 17L37 24L24 16L11 24ZM6 31L24 20L42 31L36 41L24 33L12 41Z",
  Veil: "M7 41V21C7 1 41 1 41 21V41L32 36L24 42L16 36Z",
};
export function ItemIcon({ kind, ball }: { kind: Item; ball?: boolean }) {
  if (ball)
    return (
      <svg aria-hidden="true" className="rally-icon" viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="20" fill="#fffceb" stroke="#402340" strokeWidth="3" />
        <path d="M6 17Q11 5 25 5Q19 8 17 17Q12 26 10 37Q2 28 6 17" fill="#ff3957" />
        <path d="M17 17Q29 5 40 14Q44 20 43 26Q31 17 17 17" fill="#1ec7ed" />
        <path d="M17 17Q31 24 37 38Q28 45 21 43Q25 28 17 17" fill="#ffbe17" />
        <circle cx="17" cy="17" r="4" fill="#fffceb" />
      </svg>
    );
  return (
    <svg aria-hidden="true" className="rally-icon" viewBox="0 0 48 48">
      <path d={shapes[kind]} strokeLinejoin="round" strokeWidth={3} stroke="#42263e" fill={items[kind][3]} />
      <path d="M14 18L18 14" stroke="#fffbd7" strokeWidth={3} strokeLinecap="round" />
      {kind !== "Spring" && kind !== "Choir" && (
        <g fill="#362343">
          <ellipse cx="19" cy="26" rx="2" ry="3" />
          <ellipse cx="29" cy="26" rx="2" ry="3" />
        </g>
      )}
    </svg>
  );
}
