// Yaw and pitch in radians, follow distance in metres. See preset() in View.h.
import {houses} from './case.js';
import {lodges} from './libro.js';
const place=(i,p=.0,z=6.9,offset=.17)=>[lodges[i-9].s*Math.PI/2+offset,p,z,lodges[i-9].name];
export const views=[
  [-.092,-.109,25,'Riva al tramonto'],
  [.04,-.11,7.2,'Bosco'],
  [-.64,-.21,6.6,'Guado'],
  [.11,-.085,7.8,'Borgo di notte'],
  [3.04,-.16,25,'Ponte degli aceri'],
  [0,-.17,4.9,'Erba alta'],
  [1.571,-.148,6.3,'Sul ponte'],
  [Math.PI/2,-.18,7.7,'Casa rossa'],
  [1.93,-.161,5.6,'Al camino'],
  [0,-.109,6.45,'Prato dei larici'],
  [.085,-.156,6.8,'Borgo alto'],
  ...houses.map(h=>[h.s*Math.PI/2,-.093,8.35,h.name]),
  place(9,.046,8.15,-.221),[1.87,-.104,8.72,'Piazza della fontana'],place(10,.055,8.43),place(11,.054,7.52,-.216),place(12,.044,7.76),place(13,.052,7.13,-.17),
  place(14,.063,8.15,.184),place(15,.168,10.32,-.224),[1.491,.043,11.44,'Molo di Neri'],[1.536,-.113,5.64,'Borgo sul lago'],
  place(16,.239,20.58,-.32),place(17,.112,10.32,.2),place(18,.126,11.47,-.171)
];
