import { useColorScheme } from "react-native";
import { Colors } from "../constants/theme";

export function useTheme() {
    const scheme = useColorScheme(); //light | dark | null
    const mode = scheme === "dark" ? "dark" : "light";

    return {
        mode,
        colors: Colors[mode],
    };
}