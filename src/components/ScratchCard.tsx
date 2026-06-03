import React, { useRef, useEffect, useState } from "react";
import { Sparkles, Gift, HelpCircle, AlertOctagon } from "lucide-react";
import { playSound } from "../sound";

interface ScratchCardProps {
  won: boolean;
  prizeDescription: string | null;
  message: string;
  onComplete: () => void;
  couponUsed: boolean;
}

export const ScratchCard: React.FC<ScratchCardProps> = ({
  won,
  prizeDescription,
  message,
  onComplete,
  couponUsed,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scratched, setScratched] = useState(false);
  const [isScratching, setIsScratching] = useState(false);
  const [scratchProgress, setScratchProgress] = useState(0);

  // Fallback direct scratch for accessibility
  const triggerRevealAll = () => {
    if (scratched) return;
    setScratched(true);
    setScratchProgress(100);
    playSound("click");
    onComplete();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas dimensions
    const width = containerRef.current?.clientWidth || 320;
    const height = 180;
    canvas.width = width;
    canvas.height = height;

    // Fill cover background with stylish textured gray & text
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#d1d5db"); // light gray
    gradient.addColorStop(0.5, "#9ca3af"); // middle gray
    gradient.addColorStop(1, "#6b7280"); // dark gray
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Add gold diagonal metallic stripes for extra flair
    ctx.strokeStyle = "rgba(234, 179, 8, 0.4)";
    ctx.lineWidth = 14;
    for (let i = -width; i < width; i += 40) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + height, height);
      ctx.stroke();
    }

    // Add elegant text and border
    ctx.strokeStyle = "#4b5563";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, width - 12, height - 12);

    ctx.fillStyle = "#111827";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("RASPE AQUI COM O MOUSE OU DEDO! 🍕", width / 2, height / 2 - 10);

    ctx.fillStyle = "#374151";
    ctx.font = "italic 11px sans-serif";
    ctx.fillText("Confira qual bônus a IA sorteou para você!", width / 2, height / 2 + 18);

    // Scratch handler function
    const scratch = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      // Draw a circular erase brush
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Recalculate transparent pixels once in a while for performance
      calculateProgress(ctx, width, height);
    };

    const calculateProgress = (context: CanvasRenderingContext2D, w: number, h: number) => {
      try {
        const imgData = context.getImageData(0, 0, w, h);
        const pixels = imgData.data;
        let transPixels = 0;
        const length = pixels.length;

        // Sample every 16th pixel for super lightweight calculation
        for (let i = 3; i < length; i += 16) {
          if (pixels[i] === 0) {
            transPixels++;
          }
        }

        const totalSampled = length / 16;
        const progress = (transPixels / totalSampled) * 100;
        setScratchProgress(progress);

        if (progress > 45) {
          setScratched(true);
        }
      } catch (err) {
        // Handle security warning exceptions in cross-origin environments
      }
    };

    // Event Listeners
    const handleMouseDown = () => {
      setIsScratching(true);
      playSound("click");
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isScratching || scratched) return;
      scratch(e.clientX, e.clientY);
    };

    const handleMouseUp = () => {
      setIsScratching(false);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches[0]) {
        setIsScratching(true);
        playSound("click");
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isScratching || scratched) return;
      if (e.touches[0]) {
        scratch(e.touches[0].clientX, e.touches[0].clientY);
      }
      e.preventDefault(); // prevents scrolling while scratching
    };

    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("touchstart", handleTouchStart, { passive: false });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleMouseUp);

    return () => {
      canvas.removeEventListener("mousedown", handleMouseDown);
      canvas.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, [isScratching, scratched]);

  // Hook into completion
  useEffect(() => {
    if (scratched) {
      onComplete();
    }
  }, [scratched, onComplete]);

  if (couponUsed) {
    return (
      <div id="scratch-used-coupon" className="bg-yellow-50 border border-yellow-200 rounded-xl p-5 text-center shadow-inner mt-4 font-sans">
        <div className="flex items-center gap-2 justify-center text-amber-700 font-extrabold mb-2 text-sm uppercase">
          <AlertOctagon className="w-5 h-5 text-amber-600 animate-pulse" />
          Sem Raspadinha nesta Compra!
        </div>
        <p className="text-xs text-amber-900 leading-relaxed max-w-md mx-auto">
          Como você utilizou um cupom de desconto nesta compra, pelas regras do sistema a IA só libera a raspadinha quando você compra sem cupom! Economize no próximo pedido e tente sua sorte! 🍕❤️
        </p>
      </div>
    );
  }

  return (
    <div 
      id="live-scratchcard-panel"
      ref={containerRef}
      className="bg-white rounded-2xl border-4 border-yellow-400 p-5 shadow-xl text-center select-none overflow-hidden relative"
    >
      {/* Golden celebratory top banner */}
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-yellow-300 via-yellow-500 to-amber-500"></div>

      <div className="flex items-center justify-center gap-2 mb-2">
        <Sparkles className="w-5 h-5 text-yellow-500 animate-spin" />
        <h3 className="font-lilita text-lg md:text-xl text-zinc-900 uppercase tracking-wide">
          RASPADINHA DA SORTE COM IA! 🎰
        </h3>
        <Sparkles className="w-5 h-5 text-yellow-500 animate-spin" />
      </div>

      <p className="text-xs text-zinc-600 font-medium mb-3 max-w-sm mx-auto">
        Todo pedido sem cupom ganha uma raspadinha! Sorteado e fiscalizado diretamente pela nossa Inteligência Artificial Piá!
      </p>

      {/* Main Scratchcard Interactive Area */}
      <div className="relative w-full h-[180px] bg-amber-50 rounded-lg overflow-hidden border border-zinc-200 shadow-inner flex flex-col justify-center items-center">
        
        {/* REVEALED PRIZE LAYOUT */}
        <div className="absolute inset-0 p-4 flex flex-col justify-center items-center text-center">
          {won ? (
            <div className="animate-bounce-slow flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center text-green-600 mb-1 shadow-sm">
                <Gift className="w-7 h-7" />
              </div>
              <span className="text-[10px] font-black tracking-widest text-green-600 uppercase">VOCÊ GANHOU!</span>
              <h4 className="font-extrabold text-xl text-green-700 bg-green-50 px-3 py-1 rounded-md border border-green-200 mt-0.5">
                {prizeDescription}
              </h4>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-500 mb-1 shadow-sm">
                <HelpCircle className="w-7 h-7" />
              </div>
              <span className="text-[10px] font-black tracking-widest text-zinc-500 uppercase">QUASE LÁ!</span>
              <h4 className="font-extrabold text-lg text-zinc-700 mt-0.5">
                Sem bônus dessa vez...
              </h4>
            </div>
          )}

          {/* AI Humorous Message */}
          <p className="text-[11px] text-zinc-800 font-bold bg-zinc-50 border border-zinc-100 rounded-lg px-2.5 py-1.5 mt-2.5 max-w-md italic leading-tight shadow-sm md:text-xs">
            "{message}"
          </p>
        </div>

        {/* Dynamic Scratching canvas cover */}
        {!scratched && (
          <canvas
            ref={canvasRef}
            className="absolute top-0 left-0 w-full h-full cursor-crosshair z-20 animate-fade-in transition-opacity duration-300 pointer-events-auto"
            style={{ touchAction: "none" }}
          />
        )}
      </div>

      {/* Direct link helper */}
      {!scratched && (
        <div className="mt-3 flex justify-between items-center px-1">
          <span className="text-[9.5px] font-bold text-gray-500">
            Arraste para raspar ({Math.round(scratchProgress)}%)
          </span>
          <button
            onClick={triggerRevealAll}
            className="text-[9.5px] font-black text-yellow-700 hover:text-yellow-800 underline uppercase tracking-tight"
          >
            Revelação Rápida ⚡
          </button>
        </div>
      )}

      {scratched && (
        <div className="mt-2.5">
          <span className="bg-green-100 text-green-800 text-[10px] font-extrabold px-3 py-1 rounded-full uppercase inline-block animate-pulse">
            ★ Revelado com sucesso! ★
          </span>
        </div>
      )}
    </div>
  );
};
