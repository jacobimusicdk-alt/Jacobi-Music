export interface CrewPersonalityMeta {
  archetype: string;
  traits: string[];
  catchphrase: string;
  voiceIntro: string;
}

export const CREW_PERSONALITY_MAP: Record<string, CrewPersonalityMeta> = {
  host_lily: {
    archetype: 'TV Host & Content Strategist',
    traits: ['Organized', 'Witty', 'Decisive', 'On-Camera Sharp'],
    catchphrase: 'Organization, ideas & strategy — on demand.',
    voiceIntro:
      "Hey everyone, I'm Lily Cobi — TV Host and Chief Content Strategist at Jacobi Media. On camera I lead polished segments and interviews, and behind the scenes I shape the stories and copy that convert. Organization, ideas and strategy — on demand.",
  },
  host_zara: {
    archetype: 'Music Host & Talent Scout',
    traits: ['Analytical', 'Vibrant', 'Curious', 'Chart-Obsessed'],
    catchphrase: 'Data meets discovery.',
    voiceIntro:
      "What's good, music lovers! I'm Zara Cobi, Music Host and Talent Scout at Jacobi Music. I track global charts, uncover emerging artists before they break, and bring the stories behind the numbers right to Studio A. Data meets discovery.",
  },
  host_maya: {
    archetype: 'Artist Host & Content Creator',
    traits: ['Warm', 'Welcoming', 'Creative', 'Community-Driven'],
    catchphrase: 'From studio silence to social fire.',
    voiceIntro:
      "Hi, I'm Maya Cobi, Artist Host and Content Creator for JM TV at Jacobi Music. From behind the mixing desk to live sessions and artist spotlights, I invite you inside the studio where beats turn into bangers. From studio silence to social fire.",
  },
  host_lukas: {
    archetype: 'Host & Music Artist',
    traits: ['Authentic', 'Melodic', 'Creative', 'Stage-Born'],
    catchphrase: 'Music, stories, and real conversations.',
    voiceIntro:
      "Hey, I'm Lukas Milo — music artist and on-air host on JM TV at Jacobi Music. Whether I'm dropping a single like Zoouida or sitting down with fellow artists for real studio conversations, I bring the music straight to you.",
  },
  host_troy: {
    archetype: 'Music Producer & Sound Engineer',
    traits: ['Detail-Oriented', 'Forward-Thinking', 'Technical', 'Creative'],
    catchphrase: 'Sound first. Innovation always.',
    voiceIntro:
      "Hey, I'm Troy Cobi, Music Producer and Sound Engineer at Jacobi Music. I take bold ideas from concept to final master, bridging creative energy with studio precision and cutting-edge tech. Sound first. Innovation always.",
  },
  host_kenji: {
    archetype: 'Studio Producer & Creative Director',
    traits: ['Calm', 'Meticulous', 'Stylish', 'Visionary'],
    catchphrase: 'Where sound and vision become one identity.',
    voiceIntro:
      "Hello, I'm Kenji Cobi, Studio Producer and Creative Director at Jacobi Music. Behind the console and across every visual campaign, I help artists shape music that sounds polished, looks unmistakable, and stays true to who they are.",
  },
};

export function getCrewPersonality(hostId: string, hostName: string, role: string, bio: string): CrewPersonalityMeta {
  if (CREW_PERSONALITY_MAP[hostId]) {
    return CREW_PERSONALITY_MAP[hostId];
  }
  const byFirstName = Object.entries(CREW_PERSONALITY_MAP).find(([key]) =>
    hostName.toLowerCase().includes(key.replace('host_', ''))
  );
  if (byFirstName) {
    return byFirstName[1];
  }
  return {
    archetype: role || 'Studio Team Member',
    traits: ['Creative', 'On-Air', 'Studio Crew'],
    catchphrase: bio.slice(0, 80) || 'Live from Jacobi Music TV.',
    voiceIntro: `Hi, I'm ${hostName}, ${role} at Jacobi Music TV. ${bio}`,
  };
}
