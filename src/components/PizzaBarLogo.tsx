import React from "react";
import logoUrl from "../assets/images/pizzabar_logo.webp";

interface PizzaBarLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

export default function PizzaBarLogo({ className = "", size = "md" }: PizzaBarLogoProps) {
  // Determine dimensions based on size variant if className is not specified
  const sizeClasses = {
    sm: "w-12 h-12",
    md: "w-20 h-20",
    lg: "w-24 h-24",
    xl: "w-36 h-36",
  };

  const selectedSizeClass = className ? className : sizeClasses[size];

  return (
    <img 
      id="pizzabar-brand-logo"
      src={logoUrl} 
      alt="Pizza Bar Curitiba Logo" 
      className={`object-contain select-none shrink-0 ${selectedSizeClass}`}
      referrerPolicy="no-referrer"
    />
  );
}
