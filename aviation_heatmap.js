(function(){

    "use strict";

    if(typeof L==="undefined")return;

    const gradient=[
        [0.00,[0,0,180]],
        [0.18,[0,100,255]],
        [0.36,[0,220,220]],
        [0.52,[30,210,70]],
        [0.68,[255,230,0]],
        [0.84,[255,115,0]],
        [1.00,[210,0,25]]
    ];

    function palette(){

        const out=new Uint8ClampedArray(256*3);

        for(let i=0;i<256;i++){

            const v=i/255;

            for(let j=1;j<gradient.length;j++){

                if(v>gradient[j][0])continue;

                const [a,ca]=gradient[j-1];
                const [b,cb]=gradient[j];

                const f=(v-a)/(b-a);

                for(let c=0;c<3;c++){

                    out[i*3+c]=Math.round(
                        ca[c]+(cb[c]-ca[c])*f
                    );

                }

                break;
            }
        }

        return out;
    }

    const colors=palette();

    window.SuperiorHeatmap=L.Layer.extend({

        initialize:function(){

            this.points=[];

            this.settings={
                radius:22,
                opacity:.78,
                intensity:1,
                scale:1
            };

        },

        onAdd:function(map){

            this._map=map;

            this.canvas=L.DomUtil.create(
                "canvas",
                "superior-heatmap-canvas leaflet-layer"
            );

            this.canvas.style.pointerEvents="none";

            map.getPanes().overlayPane.appendChild(
                this.canvas
            );

            this.buffer=document.createElement("canvas");

            map.on(
                "moveend zoomend resize",
                this.redraw,
                this
            );

            map.on(
                "zoomstart",
                this.hide,
                this
            );

            this.redraw();

        },

        onRemove:function(map){

            map.off(
                "moveend zoomend resize",
                this.redraw,
                this
            );

            map.off(
                "zoomstart",
                this.hide,
                this
            );

            this.canvas.remove();

            this._map=null;

        },

        hide:function(){

            if(this.canvas)
                this.canvas.style.visibility="hidden";

        },

        setData:function(points,settings){

            this.points=points;

            this.settings={
                ...this.settings,
                ...settings
            };

            this.redraw();

        },

        redraw:function(){

            if(!this._map || !this.canvas)return;

            const map=this._map;
            const size=map.getSize();

            if(size.x<1 || size.y<1)return;

            const ratio=Math.min(
                window.devicePixelRatio||1,
                1.5
            );

            const w=Math.round(size.x*ratio);
            const h=Math.round(size.y*ratio);

            const topLeft=map.containerPointToLayerPoint(
                [0,0]
            );

            L.DomUtil.setPosition(
                this.canvas,
                topLeft
            );

            this.canvas.width=w;
            this.canvas.height=h;

            this.canvas.style.width=size.x+"px";
            this.canvas.style.height=size.y+"px";
            this.canvas.style.visibility="visible";

            this.buffer.width=w;
            this.buffer.height=h;

            const ctx=this.buffer.getContext(
                "2d",
                {willReadFrequently:true}
            );

            const out=this.canvas.getContext("2d");

            out.clearRect(0,0,w,h);
            ctx.clearRect(0,0,w,h);

            if(!this.points.length)return;

            const radius=Math.max(
                5,
                this.settings.radius*ratio
            );

            const scale=Math.max(
                1,
                this.settings.scale
            );

            const sprite=document.createElement(
                "canvas"
            );

            sprite.width=Math.ceil(radius*2);
            sprite.height=Math.ceil(radius*2);

            const sg=sprite.getContext("2d");

            const g=sg.createRadialGradient(
                radius,radius,0,
                radius,radius,radius
            );

            g.addColorStop(0,"rgba(0,0,0,1)");
            g.addColorStop(.30,"rgba(0,0,0,.85)");
            g.addColorStop(.65,"rgba(0,0,0,.28)");
            g.addColorStop(1,"rgba(0,0,0,0)");

            sg.fillStyle=g;
            sg.fillRect(
                0,0,sprite.width,sprite.height
            );

            for(const p of this.points){

                const q=map.latLngToContainerPoint(
                    [p[0],p[1]]
                );

                const x=q.x*ratio;
                const y=q.y*ratio;

                if(
                    x < -radius ||
                    y < -radius ||
                    x > w+radius ||
                    y > h+radius
                )continue;

                const weight=Math.min(
                    1,
                    Math.log1p(p[2])/
                    Math.log1p(scale)
                );

                ctx.globalAlpha=Math.min(
                    .95,
                    weight*.30*
                    this.settings.intensity
                );

                ctx.drawImage(
                    sprite,
                    x-radius,
                    y-radius
                );

            }

            ctx.globalAlpha=1;

            const image=ctx.getImageData(
                0,0,w,h
            );

            const data=image.data;

            for(let i=0;i<data.length;i+=4){

                const a=data[i+3];

                if(a<6){

                    data[i+3]=0;
                    continue;

                }

                const index=Math.min(
                    255,
                    Math.round(a*1.25)
                )*3;

                data[i]=colors[index];
                data[i+1]=colors[index+1];
                data[i+2]=colors[index+2];

                data[i+3]=Math.round(
                    Math.min(255,a*1.8)*
                    this.settings.opacity
                );

            }

            out.putImageData(image,0,0);

        }

    });

})();
