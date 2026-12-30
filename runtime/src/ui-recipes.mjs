import {instance} from './ui-source.mjs';

const briefs = [
  ['Launch','Release studio','Plan the next version','Build queue','14','Ready for review'],
  ['Fitness','Training week','Keep a consistent rhythm','Minutes active','185','New personal best'],
  ['Reading','Reading room','Notes from your library','Books read','26','Next on the shelf'],
  ['Design','Design review','A space for creative feedback','Iterations','08','Prototype ready'],
  ['Travel','Field notes','Collect the places you visit','Locations','32','Route updated'],
  ['Garden','Greenhouse','A seasonal planting journal','Seedlings','86','Time to water'],
  ['Learning','Course studio','Make time for deep work','Lessons','12','Next lesson available'],
  ['Events','Event desk','Bring people together','Guests','248','Check-in open'],
  ['Music','Listening room','Explore a personal record collection','Albums','182','Collection updated'],
  ['Photography','Photo archive','Organize your favorite frames','Photos','1,492','Import complete'],
  ['Writing','Manuscript','A quiet place for drafts','Words','8,940','Draft saved'],
  ['Community','Community hub','Keep up with the group','Members','675','Invitations sent']
];

const sections = {
  overview:['metric','progress','notice'], schedule:['date','event','checklist'],
  preferences:['switch','slider','swatch'], contact:['profile','email','notes'],
  activity:['stats','timeline','badge'], membership:['price','profile','switch'],
  collection:['search','tile','metric'], intake:['notes','email','date'],
  planning:['counter','date','progress'], workspace:['search','checklist','notice'],
  forecast:['stats','progress','event'], journal:['quote','notes','timeline'],
  team:['profile','badge','checklist'], setup:['swatch','notes','switch'],
  capacity:['metric','counter','slider'], reminders:['event','switch','date'],
  highlights:['tile','quote','stats'], tools:['code','search','switch'],
  milestones:['timeline','progress','checklist'], directory:['search','profile','email']
};

const layouts = [
  ['Split','hero','profile',310,24,18], ['Stack','banner','timeline',640,12,8],
  ['Compact','badge','metric',180,8,6], ['Editorial','quote','hero',340,28,2],
  ['Spotlight','tile','notice',245,18,24], ['Report','metric','banner',260,12,12],
  ['Index','search','tile',220,14,16], ['Board','banner','checklist',290,22,32],
  ['Focus','hero','event',480,32,28], ['Feed','profile','quote',385,16,10]
];

export const recipes = briefs.flatMap(([category],brief) =>
  Object.keys(sections).flatMap(section => layouts.map(([layout],index) => ({
    id:[category,section,layout].join('-').toLowerCase(),
    title:category+' / '+section+' / '+layout,category,section,brief,index
  }))));

export function recipeState(recipe) {
  const [,title,subtitle,metric,amount,status] = briefs[recipe.brief];
  const [,first,last,width,gap,radius] = layouts[recipe.index];
  const items = [first,...sections[recipe.section],last].map(instance);
  for (const item of items) {
    if (['hero','banner','tile'].includes(item[0])) [item[2],item[3]]=[title,subtitle];
    if (['metric','stats'].includes(item[0])) [item[2],item[3]]=[metric,amount];
    if (['notice','event','timeline','badge'].includes(item[0])) item[2]=status;
  }
  // Keep the subject visible even in layouts that start with an input.
  if (!items.some(([kind])=>['hero','tile','banner'].includes(kind)))
    items.unshift(['hero','intro',title,subtitle]);
  return {items,width,gap,radius,hue:(recipe.brief*29+recipe.index*7)%360,tone:recipe.index};
}
