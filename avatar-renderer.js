(() => {
  "use strict";

  const catalog=window.CharacterAssetCatalog;
  const catalogGroups=catalog?.groups||{masculine:[],feminine:[]};
  const HAIR_COLORS=(catalogGroups.masculine||[]).find(group=>group.key==="hairColor")?.items||[];
  const DEFAULT_APPEARANCE = {
    hairstyle:"original",
    hairColor:"original",
    eyes:"original",
    eyebrows:"original",
    mouth:"original",
    faceAccessory:"none",
    facialHair:"none",
    facialMark:"none",
    headwear:"none",
    extra:"none",
    earrings:"none",
    hairAdornment:"none",
    clothing:"original",
    shoes:"original",
    effect:"none"
  };

  function groupsFor(presentation){
    const key=presentation==="feminine"?"feminine":"masculine";
    return (catalogGroups[key]||[]).map(group=>({
      ...group,
      options:[
        {id:group.defaultId,label:group.defaultId==="none"?"Sem item":"Padrão",reset:true},
        ...group.items
      ]
    }));
  }

  const BODY_SOURCE="src/Folha de sprites RPG em pixel art.png";
  const imagePromises=new Map();
  const baseSpriteCache=new Map();
  const loadedImages=new Map();
  const colorizedImages=new Map();
  const assetsReady=catalog?.groups?loadImage(BODY_SOURCE):Promise.resolve(null);

  function loadImage(source){
    if(imagePromises.has(source))return imagePromises.get(source);
    const promise=new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>{loadedImages.set(source,image);resolve(image)};
      image.onerror=()=>reject(new Error(`Não foi possível carregar o asset do personagem: ${source}`));
      image.src=new URL(source,document.baseURI).href;
    });
    imagePromises.set(source,promise);
    return promise;
  }

  function colorize(source,color){
    const cacheKey=`${source.src}:${color}`;
    if(colorizedImages.has(cacheKey))return colorizedImages.get(cacheKey);
    const canvas=document.createElement("canvas");
    canvas.width=source.naturalWidth;
    canvas.height=source.naturalHeight;
    const context=canvas.getContext("2d");
    context.drawImage(source,0,0);
    context.globalCompositeOperation="source-atop";
    context.globalAlpha=.65;
    context.fillStyle=color;
    context.fillRect(0,0,canvas.width,canvas.height);
    context.globalAlpha=1;
    context.globalCompositeOperation="source-over";
    colorizedImages.set(cacheKey,canvas);
    return canvas;
  }

  function baseSprite(presentation,replaceHair,bodyImage){
    const key=`${presentation}:${replaceHair}`;
    if(baseSpriteCache.has(key))return baseSpriteCache.get(key);
    const canvas=document.createElement("canvas");
    canvas.width=260;
    canvas.height=405;
    const context=canvas.getContext("2d",{willReadFrequently:true});
    const bodyY=presentation==="feminine"?520:20;
    context.drawImage(bodyImage,18,bodyY,260,405,0,0,260,405);
    if(replaceHair){
      const imageData=context.getImageData(0,0,canvas.width,canvas.height);
      const pixels=imageData.data;
      const hairPixels=new Uint8Array(canvas.width*canvas.height);
      const maxY=presentation==="feminine"?230:185;
      const skinColors=new Map();
      for(let y=185;y<205;y++){
        for(let x=95;x<185;x++){
          const index=(y*canvas.width+x)*4;
          const r=pixels[index],g=pixels[index+1],b=pixels[index+2];
          if(r>180&&g>100&&b>70&&r-g>25&&r-b>35){
            const key=`${r},${g},${b}`;
            skinColors.set(key,(skinColors.get(key)||0)+1);
          }
        }
      }
      const skinTone=(skinColors.size?[...skinColors.entries()].sort((a,b)=>b[1]-a[1])[0][0]:"253,193,154").split(",").map(Number);
      for(let y=18;y<maxY;y++){
        for(let x=0;x<canvas.width;x++){
          const index=(y*canvas.width+x)*4;
          const r=pixels[index],g=pixels[index+1],b=pixels[index+2];
          const brownHair=r>=15&&r<230&&g>=5&&g<175&&b>=2&&b<160&&r>g*1.08&&g>b*.7&&r-b>16;
          const hairRibbon=presentation==="feminine"&&y<110&&r>170&&g<180&&b>115&&b>g*1.1&&r>g*1.08;
          if(brownHair||hairRibbon){
            hairPixels[y*canvas.width+x]=1;
          }
        }
      }
      for(let y=1;y<maxY-1;y++){
        for(let x=1;x<canvas.width-1;x++){
          const index=(y*canvas.width+x)*4;
          if(pixels[index]>95||pixels[index+1]>95||pixels[index+2]>95)continue;
          for(let offsetY=-1;offsetY<=1;offsetY++){
            for(let offsetX=-1;offsetX<=1;offsetX++){
              if(hairPixels[(y+offsetY)*canvas.width+x+offsetX]){
                hairPixels[y*canvas.width+x]=1;
                break;
              }
            }
            if(hairPixels[y*canvas.width+x])break;
          }
        }
      }
      hairPixels.forEach((isHair,index)=>{
        if(!isHair)return;
        const offset=index*4,x=index%canvas.width,y=Math.floor(index/canvas.width);
        const headX=(x-132)/56,headY=(y-164)/65;
        if(headX*headX+headY*headY<=1){
          pixels[offset]=skinTone[0];
          pixels[offset+1]=skinTone[1];
          pixels[offset+2]=skinTone[2];
          pixels[offset+3]=255;
        }else{
          pixels[offset+3]=0;
        }
      });
      context.putImageData(imageData,0,0);
    }
    baseSpriteCache.set(key,canvas);
    return canvas;
  }

  function optionFor(groups,key,id){
    const current=groups.find(item=>item.key===key);
    return current&&current.options.find(option=>option.id===id);
  }

  function drawOption(context,groups,appearance,key){
    const option=optionFor(groups,key,appearance[key]);
    const current=groups.find(item=>item.key===key);
    if(!option||!option.asset||!current)return;
    let sprite=loadedImages.get(option.asset);
    if(!sprite)throw new Error(`O asset do item ${option.label} não foi carregado: ${option.asset}`);
    if(key==="hairstyle"&&appearance.hairColor!=="original"){
      const color=HAIR_COLORS.find(item=>item.id===appearance.hairColor);
      if(color)sprite=colorize(sprite,color.color);
    }
    const target=option.placement||current.placement;
    context.drawImage(sprite,target.x,target.y,target.width,target.height);
  }

  const renderVersions=new WeakMap();
  function renderFallback(canvas){
    const context=canvas.getContext("2d");
    context.clearRect(0,0,canvas.width,canvas.height);
    context.font="120px sans-serif";
    context.textAlign="center";
    context.textBaseline="middle";
    context.fillText("🙂",canvas.width/2,canvas.height/2);
    canvas.dataset.renderWarning="Catálogo de personagens ausente; restaure os arquivos LPC para habilitar a personalização.";
    canvas.title=canvas.dataset.renderWarning;
  }
  function render(canvas,appearance){
    if(!(canvas instanceof HTMLCanvasElement))return;
    if(appearance?.lpcSelections&&window.LPCUniversalRenderer){
      window.LPCUniversalRenderer.ready.then(()=>{
        window.LPCUniversalRenderer.render(canvas,appearance);
      }).catch(error=>{
        if(!catalog?.groups)renderFallback(canvas);
        else{
          canvas.dataset.renderError=error.message;
          console.error(error);
        }
      });
      return;
    }
    if(!catalog?.groups){
      renderFallback(canvas);
      return;
    }
    if(appearance?.lpcKey && window.LPCAssetStore){ window.LPCAssetStore.render(canvas, appearance); return; }
    const version=(renderVersions.get(canvas)||0)+1;
    renderVersions.set(canvas,version);
    const normalized=normalize(appearance);
    if(normalized.hairstyle==="original"&&normalized.hairColor!=="original"){
      normalized.hairstyle=normalized.presentation==="feminine"?"3":"0";
    }
    const groups=groupsFor(normalized.presentation);
    const selectedKeys=["clothing","shoes","facialMark","eyes","eyebrows","mouth","facialHair","hairstyle","faceAccessory","headwear","earrings","hairAdornment","extra","effect"];
    const assets=selectedKeys.map(key=>optionFor(groups,key,normalized[key])).filter(option=>option&&option.asset);
    Promise.all([assetsReady,...assets.map(option=>loadImage(option.asset))]).then(([bodyImage])=>{
      if(renderVersions.get(canvas)!==version)return;
      const context=canvas.getContext("2d");
      context.clearRect(0,0,canvas.width,canvas.height);
      context.imageSmoothingEnabled=false;
      const replaceHair=normalized.hairstyle!=="original"||normalized.hairColor!=="original";
      context.save();
      const physique={slim:.88,average:1,broad:1.16}[normalized.physique]||1;
      context.translate(canvas.width/2,0);
      context.scale(physique,1);
      context.translate(-canvas.width/2,0);
      context.drawImage(baseSprite(normalized.presentation,replaceHair,bodyImage),0,0);
      ["clothing","shoes","facialMark","eyes","eyebrows","mouth","facialHair","hairstyle","faceAccessory","headwear","earrings","hairAdornment","extra","effect"]
        .forEach(key=>{
          const selected=normalized[key];
          if(selected!=="none"&&selected!=="original")drawOption(context,groups,normalized,key);
        });
      context.restore();
      canvas.removeAttribute("data-render-error");
    }).catch(error=>{
      canvas.dataset.renderError=error.message;
      console.error(error);
    });
  }

  function normalize(saved={}){
    const portrait=saved.portrait||"";
    const legacyGender=["👩‍🚀","🧝‍♀️","🧙‍♀️"].includes(portrait)?"feminine":"masculine";
    const normalized={
      version:4,
      ...DEFAULT_APPEARANCE,
      presentation:saved.presentation==="feminine"?"feminine":saved.presentation==="masculine"?"masculine":legacyGender,
      physique:["slim","average","broad"].includes(saved.physique)?saved.physique:"average",
      lpcKey:typeof saved.lpcKey==="string"?saved.lpcKey:"",
      lpcFrameCol:Math.max(0,Number(saved.lpcFrameCol)||0),
      lpcFrameRow:Math.max(0,Number(saved.lpcFrameRow)||0),
      lpcConfig:typeof saved.lpcConfig==="string"?saved.lpcConfig:"",
      lpcBodyType:["male","female","teen","child","muscular","pregnant"].includes(saved.lpcBodyType)?saved.lpcBodyType:(saved.presentation==="feminine"?"female":"male")
    };
    if(saved.lpcSelections&&typeof saved.lpcSelections==="object"&&!Array.isArray(saved.lpcSelections)){
      normalized.lpcSelections=saved.lpcSelections;
    }
    const validValues=new Map();
    [...(catalogGroups.masculine||[]),...(catalogGroups.feminine||[])].forEach(group=>{
      if(!validValues.has(group.key))validValues.set(group.key,new Set([group.defaultId]));
      group.items.forEach(item=>validValues.get(group.key).add(item.id));
    });
    validValues.forEach((values,key)=>{
      const fallback=DEFAULT_APPEARANCE[key]||[...(catalogGroups.masculine||[]),...(catalogGroups.feminine||[])].find(group=>group.key===key).defaultId;
      const value=saved[key]??fallback;
      normalized[key]=values.has(String(value))?String(value):fallback;
    });
    return normalized;
  }

  function isUnlocked(option,progression={}){
    const unlock=option.unlock||{};
    if(unlock.level&&Number(progression.level||0)<unlock.level)return false;
    if(unlock.badge&&!(progression.badges||[]).includes(unlock.badge))return false;
    return true;
  }

  window.AvatarRenderer={
    defaults:DEFAULT_APPEARANCE,
    groupsFor,
    normalize,
    render,
    isUnlocked
  };
})();
