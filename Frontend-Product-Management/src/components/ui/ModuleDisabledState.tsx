'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, Typography } from '@mui/material';

interface ModuleDisabledStateProps {
  title: string;
  description: string;
}

export default function ModuleDisabledState({ title, description }: ModuleDisabledStateProps) {
  const router = useRouter();

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto', py: 4 }}>
      <Alert severity="warning" sx={{ mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        <Typography variant="body2">{description}</Typography>
      </Alert>
      <Button
        variant="contained"
        onClick={() => router.push('/modules')}
        sx={{ bgcolor: '#0f172a', color: '#fff', '&:hover': { bgcolor: '#1e293b' } }}
      >
        Go to Module Settings
      </Button>
    </Box>
  );
}
