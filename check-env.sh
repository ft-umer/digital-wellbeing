#!/bin/bash

# Load .env file manually and verify it
echo "Checking .env file..."
if [ -f .env ]; then
  echo "✓ .env file found"
  cat .env
else
  echo "✗ .env file not found"
fi

# Check if the API key is set
if [ -n "$EXPO_PUBLIC_GEMINI_API_KEY" ]; then
  echo "✓ EXPO_PUBLIC_GEMINI_API_KEY is set"
  echo "API Key (first 20 chars): ${EXPO_PUBLIC_GEMINI_API_KEY:0:20}..."
else
  echo "✗ EXPO_PUBLIC_GEMINI_API_KEY is not set"
fi