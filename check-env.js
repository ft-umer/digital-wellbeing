#!/usr/bin/env node

// Check if .env file is being loaded by Expo
const fs = require('fs');
const path = require('path');

console.log('📋 Environment Variable Check\n');

// Check if .env file exists
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  console.log('✓ .env file found at:', envPath);
  const envContent = fs.readFileSync(envPath, 'utf-8');
  console.log('\n📄 .env file content:');
  console.log(envContent);
} else {
  console.log('✗ .env file NOT found at:', envPath);
}

console.log('\n🔑 Environment Variables:');
console.log('EXPO_PUBLIC_GEMINI_API_KEY:', process.env.EXPO_PUBLIC_GEMINI_API_KEY ? `✓ Set (${process.env.EXPO_PUBLIC_GEMINI_API_KEY.substring(0, 20)}...)` : '✗ NOT SET');
console.log('EXPO_PUBLIC_SUPABASE_URL:', process.env.EXPO_PUBLIC_SUPABASE_URL ? '✓ Set' : '✗ NOT SET');
console.log('EXPO_PUBLIC_SUPABASE_ANON_KEY:', process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ? '✓ Set' : '✗ NOT SET');

console.log('\n💡 Note: Expo loads .env files when you run `npm run dev` or `expo start`');
console.log('   During build (android/ios), use `eas build` which respects .env files');
