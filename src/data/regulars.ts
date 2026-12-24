export interface RegularOpponent {
  id: 'intern' | 'gremlin' | 'accountant' | 'monk' | 'sumo' | 'queen' | 'mirror';
  displayName: string;
  rating: number;
  displayRating: string;
  quote: string;
  locked: boolean;
  idleSrc: string;
  pickedSrc: string;
}

export const REGULARS: RegularOpponent[] = [
  {
    id: 'intern',
    displayName: 'Intern',
    rating: 400,
    displayRating: '400',
    quote: '...Thật luôn? Ok, một ván thôi.',
    locked: false,
    idleSrc: '/assets/panels/intern-idle.jpg',
    pickedSrc: '/assets/panels/intern-picked.jpg',
  },
  {
    id: 'gremlin',
    displayName: 'Gremlin',
    rating: 800,
    displayRating: '800',
    quote: 'Heh. Đừng khóc khi thua nha.',
    locked: false,
    idleSrc: '/assets/panels/gremlin-idle.jpg',
    pickedSrc: '/assets/panels/gremlin-picked.jpg',
  },
  {
    id: 'accountant',
    displayName: 'Accountant',
    rating: 1200,
    displayRating: '1200',
    quote: 'Ngồi đi. Đừng phí thời gian của tôi.',
    locked: false,
    idleSrc: '/assets/panels/accountant-idle.jpg',
    pickedSrc: '/assets/panels/accountant-picked.jpg',
  },
  {
    id: 'monk',
    displayName: 'Monk',
    rating: 1600,
    displayRating: '1600',
    quote: 'Ngồi.',
    locked: false,
    idleSrc: '/assets/panels/monk-idle.jpg',
    pickedSrc: '/assets/panels/monk-picked.jpg',
  },
  {
    id: 'sumo',
    displayName: 'Sumo',
    rating: 1800,
    displayRating: '1800',
    quote: 'Ngồi xuống! Ăn hành no luôn!',
    locked: false,
    idleSrc: '/assets/panels/sumo-idle.jpg',
    pickedSrc: '/assets/panels/sumo-picked.jpg',
  },
  {
    id: 'queen',
    displayName: 'Queen',
    rating: 2000,
    displayRating: '2000',
    quote: 'Me? ...Được thôi.',
    locked: false,
    idleSrc: '/assets/panels/queen-idle.jpg',
    pickedSrc: '/assets/panels/queen-picked.jpg',
  },
  {
    id: 'mirror',
    displayName: '???',
    rating: 2400,
    displayRating: '----',
    quote: '',
    locked: true,
    idleSrc: '/assets/panels/mirror-idle.jpg',
    pickedSrc: '/assets/panels/mirror-idle.jpg',
  },
];
