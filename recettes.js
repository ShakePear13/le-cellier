// Carnet de recettes courtes, par style de vin. m = minutes, fine = plat plus soigné, r = région qui s'y prête.
const RECIPES=(()=>{
  const out=[], add=(style,t,m,i,p,fine,r)=>out.push({style,t,m,i,p,fine:!!fine,r:r||""});
  let s="Rouge léger";
  add(s,"Saucisses aux lentilles",45,"4 saucisses, 300 g de lentilles vertes, 2 carottes, 1 oignon, thym.",["Faire dorer les saucisses puis les réserver.","Faire revenir oignon et carottes, ajouter lentilles, thym et 80 cl d'eau.","Remettre les saucisses et laisser mijoter 30 minutes."]);
  add(s,"Poulet rôti aux herbes",75,"1 poulet, 800 g de pommes de terre, beurre, thym, ail.",["Chauffer le four à 200 °C.","Frotter le poulet de beurre et de thym, entourer de pommes de terre et d'ail.","Cuire 1 h en arrosant ; la chair doit être cuite à cœur."]);
  add(s,"Quiche lorraine",50,"1 pâte brisée, 200 g de lardons, 3 œufs, 25 cl de crème.",["Faire revenir les lardons.","Battre œufs et crème, poivrer.","Verser sur la pâte avec les lardons, cuire 35 min à 180 °C."]);
  add(s,"Planche et tartines tièdes",20,"Pain de campagne, jambon, saucisson, 150 g de fromage doux, cornichons, salade.",["Griller le pain.","Garnir de fromage et passer 5 minutes au four.","Servir avec la charcuterie, les cornichons et la salade."]);
  add(s,"Œufs en meurette",45,"8 œufs, 40 cl de vin rouge, 150 g de lardons, 200 g de champignons, 1 échalote, pain.",["Faire revenir lardons, échalote et champignons.","Ajouter le vin et réduire de moitié, lier avec une noix de beurre manié.","Pocher les œufs, napper de sauce, servir sur pain grillé."],true,"Bourgogne");
  add(s,"Filet mignon de porc aux champignons",40,"1 filet mignon, 300 g de champignons, 1 échalote, 20 cl de crème, moutarde.",["Dorer le filet de tous côtés.","Ajouter échalote et champignons, couvrir 20 minutes à feu doux.","Lier avec crème et moutarde, trancher."],true);
  s="Rouge moyen";
  add(s,"Pâtes à la bolognaise",45,"400 g de pâtes, 400 g de bœuf haché, 1 oignon, 1 carotte, 500 g de tomates concassées.",["Faire revenir oignon et carotte hachés, puis la viande.","Ajouter les tomates, laisser mijoter 30 minutes.","Servir sur les pâtes avec du parmesan."]);
  add(s,"Hachis parmentier",60,"800 g de pommes de terre, 500 g de bœuf cuit ou haché, 1 oignon, lait, beurre, fromage râpé.",["Préparer une purée.","Faire revenir l'oignon et la viande.","Monter en couches, couvrir de fromage, 25 min à 200 °C."]);
  add(s,"Burgers maison",30,"4 pains, 4 steaks hachés, 4 tranches de fromage, tomate, oignon, salade.",["Fondre les oignons à la poêle.","Cuire les steaks à cœur et poser le fromage.","Monter les burgers."]);
  add(s,"Sauté de porc à la tomate",60,"800 g d'échine, 1 oignon, 2 carottes, 400 g de tomates, laurier.",["Dorer la viande en morceaux.","Ajouter légumes, tomates et laurier.","Couvrir et mijoter 45 minutes."]);
  add(s,"Magret de canard et pommes sautées",40,"2 magrets, 800 g de pommes de terre, ail, persil.",["Quadriller la peau, cuire côté peau 8 minutes puis 4 minutes côté chair.","Laisser reposer 5 minutes.","Servir avec les pommes sautées à l'ail."],true,"Sud-Ouest");
  add(s,"Pintade rôtie aux champignons",80,"1 pintade, 400 g de champignons, 2 échalotes, bouillon, beurre.",["Dorer la pintade en cocotte.","Ajouter échalotes et un verre de bouillon, cuire 50 minutes à couvert.","Ajouter les champignons 15 minutes avant la fin."],true);
  s="Rouge puissant";
  add(s,"Entrecôte à l'échalote",25,"2 grosses entrecôtes, 4 échalotes, beurre, haricots verts.",["Sortir la viande 30 minutes avant.","Saisir à feu vif selon la cuisson voulue, laisser reposer.","Fondre les échalotes au beurre et en napper la viande."],false,"Bordeaux");
  add(s,"Steak et gratin dauphinois",75,"4 steaks, 1 kg de pommes de terre, 50 cl de crème, ail.",["Trancher les pommes de terre, mettre en plat avec crème et ail.","Cuire 1 h à 170 °C.","Saisir les steaks au dernier moment."]);
  add(s,"Merguez, saucisses et légumes grillés",35,"8 saucisses et merguez, 2 courgettes, 2 poivrons, herbes de Provence.",["Couper les légumes, huiler, ajouter les herbes.","Rôtir 25 minutes à 210 °C.","Griller les saucisses à cœur."]);
  add(s,"Gigot d'agneau à l'ail",90,"1 gigot d'environ 1,5 kg, 1 tête d'ail, romarin, 500 g de haricots blancs cuits.",["Piquer le gigot d'ail.","Rôtir à 210 °C 15 minutes puis à 180 °C environ 45 minutes.","Reposer 15 minutes, servir avec les haricots."],true,"Bordeaux");
  add(s,"Daube de bœuf",210,"1 kg de paleron, 75 cl de vin rouge, 3 carottes, 2 oignons, zeste d'orange, bouquet garni.",["Dorer la viande et les oignons.","Ajouter vin, carottes, zeste et herbes.","Mijoter 3 h à feu très doux."],true,"Rhône");
  add(s,"Cassoulet express",60,"4 cuisses de canard confites, 4 saucisses, 800 g de haricots blancs cuits, tomate, ail.",["Dorer saucisses et confit.","Mélanger haricots, tomate et ail dans un plat.","Enfouir les viandes, 35 minutes à 180 °C."],true,"Sud-Ouest");
  s="Blanc sec";
  add(s,"Moules marinières",25,"2 kg de moules, 2 échalotes, 20 cl de vin blanc, persil, beurre.",["Nettoyer les moules, jeter celles qui restent ouvertes.","Fondre les échalotes, ajouter le vin.","Cuire les moules à couvert jusqu'à ouverture, parsemer de persil."]);
  add(s,"Poisson au four au citron",30,"4 filets de poisson blanc, 2 citrons, huile d'olive, pommes de terre vapeur.",["Poser le poisson dans un plat avec citron et huile.","Cuire 15 minutes à 190 °C.","Servir avec les pommes de terre."]);
  add(s,"Salade de chèvre chaud",20,"2 crottins, pain, salade, noix, miel, vinaigrette.",["Poser le chèvre sur le pain, un filet de miel.","Passer 7 minutes au four.","Servir sur la salade avec les noix."],false,"Loire");
  add(s,"Gratin de courgettes au chèvre",50,"1 kg de courgettes, 200 g de chèvre, 3 œufs, 15 cl de crème.",["Faire revenir les courgettes.","Mélanger œufs et crème.","Assembler avec le chèvre, 30 minutes à 180 °C."]);
  add(s,"Saint-Jacques et fondue de poireaux",35,"16 noix de Saint-Jacques, 4 poireaux, beurre, 10 cl de crème.",["Fondre les poireaux 20 minutes, ajouter la crème.","Sécher les noix et les saisir 1 à 2 minutes par face.","Dresser sur les poireaux."],true);
  add(s,"Risotto aux crevettes",45,"320 g de riz à risotto, 300 g de crevettes, 1 échalote, 10 cl de vin blanc, 1 L de bouillon, parmesan.",["Nacrer le riz avec l'échalote, déglacer au vin.","Ajouter le bouillon louche par louche pendant 18 minutes.","Incorporer crevettes poêlées et parmesan."],true);
  s="Effervescent";
  add(s,"Gougères au fromage",45,"25 cl d'eau, 100 g de beurre, 150 g de farine, 4 œufs, 150 g de comté.",["Faire une pâte à choux avec eau, beurre, farine puis œufs.","Ajouter le fromage et former des petits choux.","Cuire 25 minutes à 190 °C sans ouvrir le four."],false,"Bourgogne");
  add(s,"Toasts au saumon fumé",15,"Pain de mie ou blinis, 200 g de saumon fumé, fromage frais, citron, aneth.",["Tiédir le pain.","Tartiner de fromage frais.","Ajouter saumon, citron et aneth."]);
  add(s,"Feuilletés apéritifs",30,"1 pâte feuilletée, pesto ou tapenade, fromage râpé, 1 œuf.",["Étaler la garniture sur la pâte.","Rouler, trancher, dorer à l'œuf.","Cuire 15 minutes à 200 °C."]);
  add(s,"Tartare de saumon",25,"500 g de saumon très frais adapté à la consommation crue, 1 échalote, citron vert, huile d'olive, ciboulette.",["Couper le saumon en petits dés.","Assaisonner juste avant de servir.","Servir bien frais."],true);
  add(s,"Volaille à la crème et aux champignons",50,"4 suprêmes de volaille, 300 g de champignons, 1 échalote, 25 cl de crème.",["Dorer la volaille.","Ajouter échalote et champignons.","Verser la crème et cuire 25 minutes à feu doux."],true,"Champagne");
  s="Rosé";
  add(s,"Salade niçoise",30,"Tomates, thon, 4 œufs durs, olives, haricots verts, anchois.",["Cuire œufs et haricots.","Disposer tous les ingrédients.","Assaisonner à l'huile d'olive."]);
  add(s,"Brochettes de poulet marinées",40,"600 g de poulet, 2 poivrons, citron, huile d'olive, paprika.",["Mariner le poulet 20 minutes.","Monter les brochettes.","Griller à cœur 15 minutes."]);
  add(s,"Tian de légumes et agneau haché",70,"Courgettes, aubergines, tomates, 400 g d'agneau haché, ail, thym.",["Faire revenir la viande avec l'ail.","Couvrir de légumes en rondelles.","Cuire 45 minutes à 180 °C."],true);
  return out;
})();
// Trois idées : surtout simples, davantage de plats soignés pour une belle bouteille.
function pickRecipes(w,page){
  const known=RECIPES.some(x=>x.style===w.style), byColor={Rouge:"Rouge moyen",Blanc:"Blanc sec",Rosé:"Rosé",Effervescent:"Effervescent"};
  const style=w.color==="Rosé"?"Rosé":known?w.style:byColor[w.color];
  if(!style)return{list:[],more:false,note:"Indique le style ou la couleur de cette bouteille (bouton Modifier) pour avoir des idées."};
  const pool=RECIPES.filter(x=>x.style===style).sort((a,b)=>(b.r===w.region)-(a.r===w.region));
  const nice=(w.price??0)>=15||(w.rating??0)>=4, simple=pool.filter(x=>!x.fine), fine=pool.filter(x=>x.fine);
  const take=(l,n)=>Array.from({length:Math.min(n,l.length)},(_,i)=>l[(page*n+i)%l.length]);
  const list=[...take(simple,nice?1:2),...take(fine,nice?2:1)];
  const note=(known||style==="Rosé"?`Pour un vin : ${style.toLowerCase()}.`:`Style à confirmer : idées d'après la couleur (${w.color.toLowerCase()}).`)+(nice?" Belle bouteille : des plats un peu plus soignés.":"");
  return{list,more:pool.length>3,note};
}
