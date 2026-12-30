const S=[[3,.2],[6,3],[8,4]], T=(o)=>({trail:{r:1,from:1e9,keep:.3,days:30,steps:[],...o}});
export const ALL={ live:{},
'tp0.5':T({tp:.5}),'tp1':T({tp:1}),'tp1.5':T({tp:1.5}),'tp2':T({tp:2}),
'tp1 lock.6':T({tp:1,steps:[[.6,.1]]}),'tp2 lock1':T({tp:2,steps:[[1,.2]]}),
'trail.5 keep50':T({from:.5,keep:.5}),'trail.5 keep70':T({from:.5,keep:.7}),'trail1 keep50':T({from:1,keep:.5}),'trail1 keep70':T({from:1,keep:.7}),'trail2 keep50':T({from:2,keep:.5}),
'lock1 steps':T({from:8,steps:[[1,.2],...S.slice(1)]}),'lock1.5 steps':T({from:8,steps:[[1.5,.2],...S.slice(1)]}),'lock2 steps':T({from:8,steps:[[2,.2],...S.slice(1)]}),
'half.5 steps':T({from:8,part:.5,steps:S}),'half1 steps':T({from:8,part:1,steps:S}),'half1 lock1':T({from:8,part:1,steps:[[1,.2],...S.slice(1)]}),'half2 steps':T({from:8,part:2,steps:S}),'half3 steps':T({from:8,part:3,steps:S}) };
