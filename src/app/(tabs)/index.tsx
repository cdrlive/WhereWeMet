// EXPLORE
import { Text, View, StyleSheet } from "react-native";
// view = <div>,
// text = <p> *must be used inside view
// StyleSheet = css file
import { Link } from "expo-router";

export default function Index() {
  // public class
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Home screen</Text>
      {/* jsx, js w html-like syntax
            container = name of the style
            styles.container = field/property */}
      <Link href="/saved" style={styles.linkSaved}>
        {/* links to about "page"
            styles linkAbout. can be renamed to anything and rename styles.name */}
        Go to About screen
      </Link>
      {/* creates link */}
    </View>
  );
}

const styles = StyleSheet.create({
  // method StyleSheet calls create, and is stored in styles
  container: {
    flex: 1,
    backgroundColor: "#fbfbfb",
    alignItems: "center",
    justifyContent: "center",
  },
  // container below the nav bar
  text: {
    color: "#ffffff",
  },
  linkSaved: {
    fontSize: 20,
    textDecorationLine: "underline",
    color: "#d7c4ff",
  },
});
