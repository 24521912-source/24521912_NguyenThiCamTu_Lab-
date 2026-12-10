
import {
  connectDatabase,
  disconnectDatabase,
} from '../config/database.js'

import Profile from '../models/Profile.js'

const profiles = [
  {
    profileId: 'profile-001',
    name: 'Alex Morgan',
    age: 23,
    occupation: 'Software Developer',
    bio: 'Enjoys building apps and exploring new coffee shops.',
    interests: ['Technology', 'Coffee', 'Music'],
    displayOrder: 1,
  },
  {
    profileId: 'profile-002',
    name: 'Jamie Parker',
    age: 22,
    occupation: 'Graphic Designer',
    bio: 'Creative, curious, and always looking for inspiration.',
    interests: ['Art', 'Design', 'Photography'],
    displayOrder: 2,
  },
  {
    profileId: 'profile-003',
    name: 'Taylor Reed',
    age: 24,
    occupation: 'Marketing Specialist',
    bio: 'Loves discovering new places and meeting new people.',
    interests: ['Travel', 'Reading', 'Food'],
    displayOrder: 3,
  },
  {
    profileId: 'profile-004',
    name: 'Jordan Lee',
    age: 25,
    occupation: 'Data Analyst',
    bio: 'Interested in finding stories behind numbers.',
    interests: ['Data Science', 'Chess', 'Movies'],
    displayOrder: 4,
  },
  {
    profileId: 'profile-005',
    name: 'Casey Miller',
    age: 21,
    occupation: 'University Student',
    bio: 'Enjoys learning new skills and playing sports.',
    interests: ['Badminton', 'Music', 'Gaming'],
    displayOrder: 5,
  },
  {
    profileId: 'profile-006',
    name: 'Robin Chen',
    age: 24,
    occupation: 'UX Designer',
    bio: 'Passionate about making everyday experiences better.',
    interests: ['Design', 'Hiking', 'Technology'],
    displayOrder: 6,
  },
  {
    profileId: 'profile-007',
    name: 'Sam Wilson',
    age: 26,
    occupation: 'Photographer',
    bio: 'Enjoys capturing small moments and beautiful places.',
    interests: ['Photography', 'Travel', 'Nature'],
    displayOrder: 7,
  },
  {
    profileId: 'profile-008',
    name: 'Morgan Davis',
    age: 23,
    occupation: 'Content Creator',
    bio: 'Loves storytelling, music, and creative projects.',
    interests: ['Writing', 'Music', 'Movies'],
    displayOrder: 8,
  },
]

async function seedProfiles() {
  try {
    await connectDatabase()
    await Profile.init()

    for (const profile of profiles) {
      await Profile.updateOne(
        { profileId: profile.profileId },
        { $setOnInsert: profile },
        {
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      )
    }

    const count = await Profile.countDocuments({
      profileId: {
        $in: profiles.map((profile) => profile.profileId),
      },
    })

    console.log(`Seed completed. Seed profiles: ${count}`)
  } catch (error) {
    console.error(
      'Profile seeding failed:',
      error.code || error.name
    )

    process.exitCode = 1
  } finally {
    await disconnectDatabase()
  }
}

await seedProfiles()
