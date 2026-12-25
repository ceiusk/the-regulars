export interface RegularOpponent {
  id: 'intern' | 'gremlin' | 'accountant' | 'monk' | 'sumo' | 'queen' | 'mirror';
  displayName: string;
  rating: number;
  displayRating: string;
  quote: string;
  locked: boolean;
  idleSrc: string;
  pickedSrc: string;
  beaten?: boolean;
  /** cut-out of the head and shoulders, drawn over the frame when picked so the head breaks out of it */
  popIdleSrc?: string;
  popPickedSrc?: string;
}

export const REGULARS: RegularOpponent[] = [
  {
    id: 'intern',
    displayName: 'Intern',
    rating: 400,
    displayRating: '400',
    quote: '...Thật luôn? Ok, một ván thôi.',
    locked: false,
    idleSrc: 'assets/panels/hd/intern-idle.webp',
    pickedSrc: 'assets/panels/hd/intern-picked.webp',
    popIdleSrc: 'assets/panels/hd/intern-idle-pop.webp',
    popPickedSrc: 'assets/panels/hd/intern-picked-pop.webp',
  },
  {
    id: 'gremlin',
    displayName: 'Gremlin',
    rating: 800,
    displayRating: '800',
    quote: 'Heh. Đừng khóc khi thua nha.',
    locked: false,
    idleSrc: 'assets/panels/hd/gremlin-idle.webp',
    pickedSrc: 'assets/panels/hd/gremlin-picked.webp',
    popIdleSrc: 'assets/panels/hd/gremlin-idle-pop.webp',
    popPickedSrc: 'assets/panels/hd/gremlin-picked-pop.webp',
  },
  {
    id: 'accountant',
    displayName: 'Accountant',
    rating: 1200,
    displayRating: '1200',
    quote: 'Ngồi đi. Đừng phí thời gian của tôi.',
    locked: false,
    idleSrc: 'assets/panels/hd/accountant-idle.webp',
    pickedSrc: 'assets/panels/hd/accountant-picked.webp',
    popIdleSrc: 'assets/panels/hd/accountant-idle-pop.webp',
    popPickedSrc: 'assets/panels/hd/accountant-picked-pop.webp',
  },
  {
    id: 'monk',
    displayName: 'Monk',
    rating: 1600,
    displayRating: '1600',
    quote: 'Ngồi.',
    locked: false,
    idleSrc: 'assets/panels/hd/monk-idle.webp',
    pickedSrc: 'assets/panels/hd/monk-picked.webp',
  },
  {
    id: 'sumo',
    displayName: 'Sumo',
    rating: 1800,
    displayRating: '1800',
    quote: 'Ngồi xuống! Ăn hành no luôn!',
    locked: false,
    idleSrc: 'assets/panels/hd/sumo-idle.webp',
    pickedSrc: 'assets/panels/hd/sumo-picked.webp',
  },
  {
    id: 'queen',
    displayName: 'Queen',
    rating: 2000,
    displayRating: '2000',
    quote: 'Me? ...Được thôi.',
    locked: false,
    idleSrc: 'assets/panels/hd/queen-idle.webp',
    pickedSrc: 'assets/panels/hd/queen-picked.webp',
  },
  {
    id: 'mirror',
    displayName: '???',
    rating: 2400,
    displayRating: '----',
    quote: '',
    locked: true,
    idleSrc: 'assets/panels/hd/mirror-idle.webp',
    pickedSrc: 'assets/panels/hd/mirror-idle.webp',
  },
];
