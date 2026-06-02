import { useJsApiLoader } from "@react-google-maps/api";
import { createContext, useContext, useEffect, useState } from "react";

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAP_KEY || "";

const LIBS: ("places")[] = ["places"];

const Ctx = createContext<{ isLoaded: boolean; loadError: Error | undefined }>({
  isLoaded: false,
  loadError: undefined,
});

export function MapsProvider({ children }: { children: React.ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<Error | undefined>();

  useEffect(() => {
    // Check if Google Maps is already loaded
    if (window.google?.maps) {
      setIsLoaded(true);
      return;
    }

    // Load Google Maps script manually
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places&v=weekly`;
    script.async = true;
    script.defer = true;
    
    script.onload = () => {
      setIsLoaded(true);
    };
    
    script.onerror = () => {
      setLoadError(new Error("Failed to load Google Maps API"));
      console.error("Google Maps API failed to load. Check your API key:", GOOGLE_MAPS_API_KEY);
    };
    
    document.head.appendChild(script);
    
    return () => {
      // Cleanup if needed
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };
  }, []);

  return <Ctx.Provider value={{ isLoaded, loadError }}>{children}</Ctx.Provider>;
}

export function useMaps() {
  return useContext(Ctx);
}