import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

const supabaseUrl = 'https://lwibbdghxvilrxoegpbl.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx3aWJiZGdoeHZpbHJ4b2VncGJsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1MDk5NzUsImV4cCI6MjA5NDA4NTk3NX0.slsCcnt9sIMnrqBxsvssbLS1aHONqbjkijLK4tCw6x0';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});