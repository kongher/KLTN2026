import { useContext } from "react";
import { HomeContentContext } from "./homeContentStore";

export function useHomeContent() {
  const context = useContext(HomeContentContext);
  if (!context) {
    throw new Error("useHomeContent must be used within HomeContentProvider");
  }
  return context;
}
