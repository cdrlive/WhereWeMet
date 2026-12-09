import { Text, View, StyleSheet } from 'react-native'; 
// view = <div>,
// text = <p> *must be used inside view
// StyleSheet = css file 


export default function Index() { // public class
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Home screen</Text>
    </View>
  );
  // jsx, js w html-like syntax
  // container = name of the style
  // styles.container = field/property
}

const styles = StyleSheet.create({ // method
  container: {
    flex: 1,
    backgroundColor: '#25292e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: '#fff',
  },
});
