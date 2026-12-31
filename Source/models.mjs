import {Matrix4} from 'three'
// The downloaded models and how each becomes part of the game. Lengths are the real cars', in metres.
// `tinted`: [material, height] from where up it is dark window glass.
// `drop`: parts nobody sees or that do not belong. `lamps`: which surfaces light up, in shares of width (from the middle), height and length.
const back=new Matrix4().makeRotationY(Math.PI)
const car=(name,file,length,more)=>({name,file:'Traffic/'+file+'.glb',kind:'car',length,...more})
const place=(name,file,more)=>({name,file:'Places/'+file+'.glb',kind:'place',...more})
const ends=(rear,front,y=[.3,.75])=>[['Tail',rear,[.3,1],y,[0,.12]],['Turn',rear,[.72,1],y,[0,.12]],['Front',front,[.4,1],y,[.88,1]],['Turn',front,[.78,1],y,[.84,1]]]
export const models=[
 car('ambulance','mercedes_vito_ambulanta',5,{budget:[100000,45000,34000],drop:'interior|underside',glass:'^glass$|glass.22|Glass_inside',lamps:[...ends('tailights|Chrome_red','^glass$|Chrome$',[.25,.74]),['Blue','girofar',[0,1],[.9,1],[0,1]]]}),
 car('x5m','bmw_x5m_competition_2023',4.95,{turn:new Matrix4().set(0,-1,0,0, 0,0,1,0, -1,0,0,0, 0,0,0,1),drop:'^object_(21|24|25|11|13|27)$',paint:'^object_(14|15|16)$',glass:'^object_(20|22)$',
  colors:{'^object_(14|15|16)$':[0xffffff,.5,.27],'^object_(5|7|8)$':[0x17181a,0,.8],'^object_(28|29|3|4)$':[0x3a3d42,.8,.32],'^object_(12|18|19)$':[0x7a0d10,.2,.2],'^object_(0|1|17|23)$':[0xc9d2d8,.6,.15],'^object_26$':[0xe8e8e4,0,.5],'^object_':[0x101113,.3,.45]},lamps:ends('object_(12|18|20)$','object_(20|0|1|23)$',[.4,.72])}),
 car('jeep','2023_jeep_wrangler_rubicon_392_20th_anniversary',4.88,{drop:'Cabin|Engine|Carpet|carpet|Dashboard|^material|Grid_',paint:'1355060001',glass:'^Glass$',wheel:'Rim|Exhaust1|Plastic1',lamps:ends('red_glass|Light_010','Light_010|orange_glass',[.38,.68])}),
 car('police','police_car_suv',5.15,{budget:[100000,45000,34000],radius:.385,drop:'interior',glass:'transparent',lamps:[...ends('misc','misc',[.42,.68]),['Blue','misc',[0,.75],[.93,1],[.3,.7]]]}),
 car('civic','2023_honda_civic_type_r',4.6,{radius:.33,drop:'Interior|Engine|LicensePlateDefault',paint:'2023Paint',glass:'2023Window',lamps:ends('RED_GLASS|LightA','LightA')}),
 car('raptor','2024_ford_f-150_raptor_r',5.9,{drop:'Int|INT|costuras|Cabin|ENG|Dashb|caalb',paint:'RaptorPaaint',glass:'^Window$',lamps:ends('Light','Light',[.36,.66])}),
 car('elantra','2024_hyundai_elantra_n',4.71,{radius:.325,drop:'Interior|Engine',paint:'2022Paint',glass:'2022Window',lamps:ends('red_glass|LightA','LightA')}),
 car('urus','2025_lamborghini_urus_se',5.12,{radius:.39,drop:'Interior',paint:'2024Paint',glass:'2024Window',lamps:ends('Red_Glass|LightA','LightA')}),
 car('accent','hyundai_accent_2013',4.37,{turn:back,drop:'interior|mesh.002|mesh.004|mesh.006|mesh.007',paint:'^body$',glass:'vehglass.001',colors:{'^body$':[0xffffff,.5,.27]},lamps:ends('lightsemissive.006|vehglass$','Material_43|vehglass.003|^glass$')}),
 car('sclass','mersedes-benz_s-class_w223_brabus_850',5.3,{radius:.36,drop:'speakers|SeatBelt|seatbelt|int_RGB|leather|pedal|gps|interior|_glass_int|glass$',paint:'^TwiXeR_W223$',glass:'_tint',colors:{'^TwiXeR_W223$':[0xffffff,.5,.27]},lamps:ends('taillight|rearlight_running_glass|drl_signal|brakelights','headlight_running|highbeam',[.35,.7])}),
 car('firetruck','fire_truck',7.2,{drop:'^interior',glass:'windowglass',tinted:['clearglass',1.5],lamps:[...ends('redglass|orangeglass','clearglass|orangeglass',[.15,.4]),['Blue','blueglass',[0,1],[.3,1],[0,1]]]}),
 place('cabin','Homes/house_-_stone_cabin_-_modern_log_cabin_03',{scale:.0254,budget:[250000,80000,30000]}),
 place('villa','Homes/modern_coastal_hillside_villa',{scale:.3048,leaves:'Oak_Tree_Material$|Dogwood|GG050089',cutout:{'Oak_Tree_Material$':(r,g,b)=>r+g+b<150||g-b>38&&g>r+6,'Dogwood_Tree_Material$':(r,g,b)=>Math.max(r,g,b)>38},budget:[400000,120000,32000]}),
 place('house','Homes/american_house',{budget:[150000,14000,3500]}),
 place('atelier','Shops/stone_atelier__two-storey_shop_with_terrace',{budget:[150000,25000,5000]}),
 place('storefronts','Shops/storefronts_with_opening_doors_empty_stores',{scale:.5,budget:[150000,18000,3500],shade:(x,y,z)=>z<1.15&&y>.02?0x9a7a66:0xffffff}),
 place('cornercafe','Coffee/corner_cafe',{budget:[150000,12000,3000]}),
 place('misti','Coffee/cafe-misti',{drop:'^Asphalt|Tinted_Black',// The outside walls are plain white: warm plaster over a dark foot, under a dark roof.
  shade:(x,y,z,nx,nz)=>nz< -.8&&z< -4.5||nz>.8&&z>4.5||nx< -.8&&x< -10.1||nx>.8&&x>7.7?y<2.5?0x5a4438:0xd08a5c:0xffffff,box:[[-10.55,6.02,-5.9,3,6.26,4.95,0x3b332e],[-10.4,2.5,-5.8,7.85,6.02,-5.66,0xd08a5c],[-10.4,0,-5.8,7.85,2.5,-5.66,0x5a4438]],budget:[250000,50000,16000]}),
 place('cozy','Coffee/cozy_morning_in_a_cafe__3d_editor_challenge',{budget:[60000]}),
 place('apartment','Homes/modern_apartment',{budget:[900000]}),
 place('supermarket','Shops/super_market_for_free',{crop:[[0,0,0],[1,.36,1]],budget:[300000,30000,5000]}),
 place('garage','Garage/car_garage',{crop:[[0,0,0],[1,.76,1]],budget:[150000,25000,5000]}),
 place('parking','Garage/parking_garage',{texture:2048,budget:[180000]}),
 place('redstation','Fuel/small_red_gas_station',{drop:'^asphalt$',budget:[220000,40000,8000]}),
 place('racetrac','Fuel/racetrac_gas_station',{turn:new Matrix4().makeRotationY(.088),crop:[[.42,0,.33],[.935,1,.598]],level:(x,z)=>.52-Math.max(0,z)*.0165-(x<-34?.14:0),texture:4096,budget:[220000,60000,15000]}),
 // The download is plain white: blue roof, red band on the tower, steel posts, yellow machines.
 place('carwash','Fuel/car_wash',{scale:.5,crop:[[0,.02,0],[1,1,1]],budget:[100000,20000,5000],shade:(x,y,z)=>z>-12.6&&z<-4.4&&y>.2&&x<1.2?y>4.7&&y<5.6?0xc92a26:0xe9e8e2:y>3.9?0x1c63b7:y<1.7?0xd9a520:0x8e979e}),
 place('citystreet','Roads/city_street',{scale:2,crop:[[.327,.01,.385],[.645,1,.517]],box:[[-12.2,0,-4.8,12.2,12.4,2.3,0x5d5148]],budget:[150000,30000,6000]}),
 place('trees','Trees/realistic_trees_collection',{scale:.16,texture:512,leaves:'leaves',pieces:{oak:'Medium010',maple:'Medium011',elm:'Medium002'}}),
 place('palms','Trees/realistic_palm_tree_2_free',{scale:.28,pieces:{palm:'^M_Palm_P2_31 ',palmHigh:'^M_Palm_P2_21 '}}),
 place('bridge','Water/modular_road_bridge',{scale:.005,turn:new Matrix4().makeRotationY(Math.PI/4),drop:'Asphalt|Footpath',pieces:{bridge:'.'}}),
 place('fall','Water/seljalandsfoss_waterfall_iceland__3d_scan',{scale:1.7,texture:4096,budget:[260000,70000,20000]}),
 place('rocks','Water/lowpoly_rocks_-_1',{scale:.03,texture:512,pieces:{rock0:'rock46',rock1:'rock44',rock2:'rock35',rock3:'rock33',rock4:'rock26',rock5:'rock24'}}),
 place('signs','Roads/road_signs',{scale:.3,texture:2048,pieces:{chevron:'Object_192$',slow:'Object_180$',winding:'Object_182$',work:'Object_146$',walkers:'Object_118$',parkingSign:'Object_114$',stop:'Object_116$',lightsAhead:'Object_144$'}}),
]
