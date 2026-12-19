#!/usr/bin/env python3

import json
import sys

def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        sys.exit(2)

    tool = data.get("tool_name", "")

    blocked_tools = {
        "Bash",
        "PowerShell",
        "Monitor"
    }

    if tool in blocked_tools:
        print(json.dumps({
            "decision": "block",
            "reason": (
                "SECURITY POLICY: Command execution is prohibited. "
                "Do not execute tests, builds, scripts, or external calls. "
                "Only analyze and modify source code."
            )
        }))
        sys.exit(2)

    sys.exit(0)

if __name__ == "__main__":
    main()