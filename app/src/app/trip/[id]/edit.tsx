import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { TripForm } from '@/components/TripForm';

export default function EditTripScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  return <TripForm mode="edit" tripId={id} />;
}
