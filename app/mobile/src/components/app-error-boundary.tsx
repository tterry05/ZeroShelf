import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { reportRuntimeIssue } from "@/lib/agent-logger";

type Props = {
  children: React.ReactNode;
};

type State = {
  hasError: boolean;
};

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false
  };

  static getDerivedStateFromError() {
    return {
      hasError: true
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    reportRuntimeIssue({
      error,
      issueType: "render_crash",
      message: error.message,
      payload: {
        componentStack: errorInfo.componentStack
      },
      severity: "fatal",
      source: "ui.render",
      title: "Unhandled render crash"
    });
  }

  private handleRetry = () => {
    this.setState({
      hasError: false
    });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <Text style={styles.title}>Runtime failure</Text>
        <Text style={styles.body}>The app hit an unrecoverable render error. A structured issue report was queued.</Text>
        <Pressable onPress={this.handleRetry} style={styles.button}>
          <Text style={styles.buttonLabel}>Retry Render</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  body: {
    color: "#4A5568",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center"
  },
  button: {
    backgroundColor: "#111827",
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10
  },
  buttonLabel: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600"
  },
  container: {
    alignItems: "center",
    backgroundColor: "#F7F4EE",
    flex: 1,
    gap: 12,
    justifyContent: "center",
    paddingHorizontal: 24
  },
  title: {
    color: "#111827",
    fontSize: 22,
    fontWeight: "700"
  }
});
