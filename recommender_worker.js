'use strict';
importScripts('recommender_engine.js?v=pa10i');
let roster;
self.onmessage=({data})=>{
 if(data.catalog){roster=data.catalog;return;}
 const {key,state,full,filter}=data;
 const engine=self.ParanoizeRecommender;
 const result=full?engine.rankSwaps(roster,state,filter):engine.rank(roster,state,filter);
 self.postMessage({key,result});
};
