import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  CharacterProfile,
  DownloadRecord,
  RenderJobRecord,
  StoryEpisode,
  StoryProjectRecord,
  StudioProjectRecord,
  UserAccountDoc,
} from '../types';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function shrinkImageForFirestore(src?: string, maxLen = 140000): Promise<string | undefined> {
  if (!src) return undefined;
  if (!src.startsWith('data:image/')) {
    return src.slice(0, 2000);
  }
  if (src.length <= maxLen) return src;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 420;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(undefined);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', 0.78);
      resolve(compressed.length <= maxLen ? compressed : undefined);
    };
    img.onerror = () => resolve(undefined);
    img.src = src;
  });
}

interface FirebaseContextValue {
  user: User | null;
  isAuthReady: boolean;
  account: UserAccountDoc | null;
  authError: string | null;
  projects: StudioProjectRecord[];
  characters: CharacterProfile[];
  storyProjects: StoryProjectRecord[];
  renderJobs: RenderJobRecord[];
  downloads: DownloadRecord[];
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateUserPreferences: (patch: { displayName?: string; photoURL?: string; preferredEngine?: string }) => Promise<void>;
  saveStudioProject: (input: {
    type: 'dance' | 'story';
    title: string;
    status?: 'draft' | 'active';
    thumbnailUrl?: string;
    configSummary: string;
  }) => Promise<string | null>;
  deleteStudioProject: (projectId: string) => Promise<void>;
  saveCharacter: (input: Omit<CharacterProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string | null>;
  updateCharacter: (characterId: string, patch: Partial<Omit<CharacterProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  deleteCharacter: (characterId: string) => Promise<void>;
  createStoryWithEpisodes: (
    story: Omit<StoryProjectRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    episodes: Array<Omit<StoryEpisode, 'id' | 'ownerId' | 'storyId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<{ storyId: string; episodes: StoryEpisode[] } | null>;
  loadStoryEpisodes: (storyId: string) => Promise<StoryEpisode[]>;
  updateStoryEpisode: (
    storyId: string,
    episodeId: string,
    patch: Partial<Pick<StoryEpisode, 'title' | 'description' | 'openingNote' | 'closingNote' | 'cliffhanger' | 'musicMood' | 'scenes' | 'status'>>
  ) => Promise<void>;
  createRenderJob: (input: {
    module: 'dance' | 'story';
    title: string;
    provider: string;
    status: RenderJobRecord['status'];
    progress: number;
    outputMediaId?: string;
    errorMessage?: string;
  }) => Promise<string | null>;
  updateRenderJob: (
    jobId: string,
    patch: Partial<Pick<RenderJobRecord, 'status' | 'progress' | 'outputMediaId' | 'errorMessage'>>
  ) => Promise<void>;
  logDownloadRecord: (input: {
    title: string;
    module: 'dance' | 'story';
    format: string;
    aspectRatio: '9:16' | '16:9' | '1:1';
    quality: '720p' | '1080p';
    mediaId?: string;
  }) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [account, setAccount] = useState<UserAccountDoc | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [projects, setProjects] = useState<StudioProjectRecord[]>([]);
  const [characters, setCharacters] = useState<CharacterProfile[]>([]);
  const [storyProjects, setStoryProjects] = useState<StoryProjectRecord[]>([]);
  const [renderJobs, setRenderJobs] = useState<RenderJobRecord[]>([]);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setIsAuthReady(true);
      setAuthError(null);

      if (firebaseUser && firebaseUser.emailVerified) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const payload: UserAccountDoc = {
              ownerId: firebaseUser.uid,
              displayName: (firebaseUser.displayName || 'MotionVerse Creator').slice(0, 120),
              email: (firebaseUser.email || 'creator@motionverse.ai').slice(0, 200),
              ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL.slice(0, 2048) } : {}),
              planTier: 'free',
              creditsRemaining: 25,
              monthlyQuota: 25,
              preferredEngine: 'wan_replicate',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(userRef, payload);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
        }
      } else {
        setAccount(null);
        setProjects([]);
        setCharacters([]);
        setStoryProjects([]);
        setRenderJobs([]);
        setDownloads([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isAuthReady || !user) return;

    const uid = user.uid;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            setAccount(snap.data() as UserAccountDoc);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'projects'), where('ownerId', '==', uid), orderBy('updatedAt', 'desc')),
        (snap) => {
          setProjects(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'characters'), where('ownerId', '==', uid), orderBy('updatedAt', 'desc')),
        (snap) => {
          setCharacters(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'characters')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'storyProjects'), where('ownerId', '==', uid), orderBy('updatedAt', 'desc')),
        (snap) => {
          setStoryProjects(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'storyProjects')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'renderJobs'), where('ownerId', '==', uid), orderBy('createdAt', 'desc')),
        (snap) => {
          setRenderJobs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'renderJobs')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'downloads'), where('ownerId', '==', uid), orderBy('createdAt', 'desc')),
        (snap) => {
          setDownloads(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'downloads')
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isAuthReady, user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setAuthError(err?.message || 'Google Sign-In failed.');
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const updateUserPreferences = useCallback(
    async (patch: { displayName?: string; photoURL?: string; preferredEngine?: string }) => {
      if (!user) return;
      const pathStr = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, pathStr);
      }
    },
    [user]
  );

  const saveStudioProject = useCallback(
    async (input: {
      type: 'dance' | 'story';
      title: string;
      status?: 'draft' | 'active';
      thumbnailUrl?: string;
      configSummary: string;
    }) => {
      if (!user) return null;
      const id = makeSafeId('proj');
      const thumb = await shrinkImageForFirestore(input.thumbnailUrl);
      const pathStr = `projects/${id}`;
      try {
        await setDoc(doc(db, 'projects', id), {
          ownerId: user.uid,
          type: input.type,
          title: input.title.slice(0, 180),
          status: input.status || 'active',
          ...(thumb ? { thumbnailUrl: thumb } : {}),
          configSummary: input.configSummary.slice(0, 600),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, pathStr);
      }
    },
    [user]
  );

  const deleteStudioProject = useCallback(
    async (projectId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'projects', projectId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
      }
    },
    [user]
  );

  const saveCharacter = useCallback(
    async (input: Omit<CharacterProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      if (!user) return null;
      const id = makeSafeId('char');
      const refUrl = await shrinkImageForFirestore(input.referenceImageUrl);
      const pathStr = `characters/${id}`;
      try {
        await setDoc(doc(db, 'characters', id), {
          ownerId: user.uid,
          name: input.name.slice(0, 100),
          role: input.role.slice(0, 100),
          appearancePrompt: input.appearancePrompt.slice(0, 1500),
          hairStyle: input.hairStyle.slice(0, 200),
          outfit: input.outfit.slice(0, 400),
          voiceName: input.voiceName,
          ...(refUrl ? { referenceImageUrl: refUrl } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, pathStr);
      }
    },
    [user]
  );

  const updateCharacter = useCallback(
    async (
      characterId: string,
      patch: Partial<Omit<CharacterProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
    ) => {
      if (!user) return;
      const cleanPatch: any = { ...patch, updatedAt: serverTimestamp() };
      if ('referenceImageUrl' in patch) {
        const compressed = await shrinkImageForFirestore(patch.referenceImageUrl);
        if (compressed) cleanPatch.referenceImageUrl = compressed;
        else delete cleanPatch.referenceImageUrl;
      }
      try {
        await updateDoc(doc(db, 'characters', characterId), cleanPatch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `characters/${characterId}`);
      }
    },
    [user]
  );

  const deleteCharacter = useCallback(
    async (characterId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'characters', characterId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `characters/${characterId}`);
      }
    },
    [user]
  );

  const createStoryWithEpisodes = useCallback(
    async (
      story: Omit<StoryProjectRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      episodes: Array<Omit<StoryEpisode, 'id' | 'ownerId' | 'storyId' | 'createdAt' | 'updatedAt'>>
    ) => {
      if (!user) return null;
      const storyId = makeSafeId('story');
      try {
        // Parent story MUST exist before subcollection Master Gate get() succeeds
        await setDoc(doc(db, 'storyProjects', storyId), {
          ownerId: user.uid,
          title: story.title.slice(0, 180),
          genre: story.genre.slice(0, 64),
          animationStyle: story.animationStyle.slice(0, 64),
          episodeDurationMin: story.episodeDurationMin,
          episodeCount: story.episodeCount,
          language: story.language.slice(0, 64),
          narrationVoice: story.narrationVoice,
          aspectRatio: story.aspectRatio,
          quality: story.quality,
          storyText: story.storyText.slice(0, 25000),
          synopsis: story.synopsis.slice(0, 2000),
          locations: story.locations.slice(0, 20),
          characterIds: story.characterIds.slice(0, 20),
          status: story.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const batch = writeBatch(db);
        const createdEpisodes: StoryEpisode[] = [];

        for (const ep of episodes) {
          const epId = makeSafeId(`ep${ep.episodeNumber}`);
          // Strip heavy inline audio/image blobs before saving structured script into Firestore (keep URLs or vault refs)
          const cleanScenes = ep.scenes.slice(0, 30).map((s) => ({
            sceneNumber: s.sceneNumber,
            title: s.title,
            setting: s.setting,
            durationSeconds: s.durationSeconds,
            visualPrompt: s.visualPrompt,
            cameraDirection: s.cameraDirection,
            narrationText: s.narrationText,
            dialogueSpeaker: s.dialogueSpeaker,
            dialogueLine: s.dialogueLine,
            sfxCue: s.sfxCue,
            musicCue: s.musicCue,
            charactersInScene: s.charactersInScene || [],
            ...(s.imageUrl && !s.imageUrl.startsWith('data:') ? { imageUrl: s.imageUrl.slice(0, 2000) } : {}),
          }));

          const epRef = doc(db, 'storyProjects', storyId, 'episodes', epId);
          const epDoc = {
            ownerId: user.uid,
            storyId,
            episodeNumber: ep.episodeNumber,
            title: ep.title.slice(0, 200),
            description: ep.description.slice(0, 1200),
            openingNote: ep.openingNote.slice(0, 800),
            closingNote: ep.closingNote.slice(0, 800),
            ...(ep.cliffhanger ? { cliffhanger: ep.cliffhanger.slice(0, 600) } : {}),
            musicMood: ep.musicMood.slice(0, 200),
            scenes: cleanScenes,
            status: ep.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          batch.set(epRef, epDoc);
          createdEpisodes.push({
            id: epId,
            ownerId: user.uid,
            storyId,
            episodeNumber: ep.episodeNumber,
            title: ep.title,
            description: ep.description,
            openingNote: ep.openingNote,
            closingNote: ep.closingNote,
            cliffhanger: ep.cliffhanger,
            musicMood: ep.musicMood,
            scenes: cleanScenes,
            status: ep.status,
          });
        }

        await batch.commit();
        return { storyId, episodes: createdEpisodes };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `storyProjects/${storyId}`);
      }
    },
    [user]
  );

  const loadStoryEpisodes = useCallback(
    async (storyId: string): Promise<StoryEpisode[]> => {
      if (!user) return [];
      const colPath = `storyProjects/${storyId}/episodes`;
      try {
        const snap = await getDocs(
          query(
            collection(db, 'storyProjects', storyId, 'episodes'),
            where('ownerId', '==', user.uid),
            orderBy('episodeNumber', 'asc')
          )
        );
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, colPath);
      }
    },
    [user]
  );

  const updateStoryEpisode = useCallback(
    async (
      storyId: string,
      episodeId: string,
      patch: Partial<Pick<StoryEpisode, 'title' | 'description' | 'openingNote' | 'closingNote' | 'cliffhanger' | 'musicMood' | 'scenes' | 'status'>>
    ) => {
      if (!user) return;
      const cleanPatch: any = { ...patch, updatedAt: serverTimestamp() };
      if (cleanPatch.scenes) {
        cleanPatch.scenes = cleanPatch.scenes.slice(0, 30).map((s: any) => ({
          sceneNumber: s.sceneNumber,
          title: s.title,
          setting: s.setting,
          durationSeconds: s.durationSeconds,
          visualPrompt: s.visualPrompt,
          cameraDirection: s.cameraDirection,
          narrationText: s.narrationText,
          dialogueSpeaker: s.dialogueSpeaker,
          dialogueLine: s.dialogueLine,
          sfxCue: s.sfxCue,
          musicCue: s.musicCue,
          charactersInScene: s.charactersInScene || [],
          ...(s.imageUrl && !String(s.imageUrl).startsWith('data:') ? { imageUrl: String(s.imageUrl).slice(0, 2000) } : {}),
        }));
      }
      try {
        await updateDoc(doc(db, 'storyProjects', storyId, 'episodes', episodeId), cleanPatch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `storyProjects/${storyId}/episodes/${episodeId}`);
      }
    },
    [user]
  );

  const createRenderJob = useCallback(
    async (input: {
      module: 'dance' | 'story';
      title: string;
      provider: string;
      status: RenderJobRecord['status'];
      progress: number;
      outputMediaId?: string;
      errorMessage?: string;
    }) => {
      if (!user) return null;
      const id = makeSafeId('job');
      try {
        await setDoc(doc(db, 'renderJobs', id), {
          ownerId: user.uid,
          module: input.module,
          title: input.title.slice(0, 180),
          provider: input.provider.slice(0, 80),
          status: input.status,
          progress: Math.max(0, Math.min(100, Math.round(input.progress))),
          ...(input.outputMediaId ? { outputMediaId: input.outputMediaId.slice(0, 128) } : {}),
          ...(input.errorMessage ? { errorMessage: input.errorMessage.slice(0, 1000) } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `renderJobs/${id}`);
      }
    },
    [user]
  );

  const updateRenderJob = useCallback(
    async (
      jobId: string,
      patch: Partial<Pick<RenderJobRecord, 'status' | 'progress' | 'outputMediaId' | 'errorMessage'>>
    ) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'renderJobs', jobId), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `renderJobs/${jobId}`);
      }
    },
    [user]
  );

  const logDownloadRecord = useCallback(
    async (input: {
      title: string;
      module: 'dance' | 'story';
      format: string;
      aspectRatio: '9:16' | '16:9' | '1:1';
      quality: '720p' | '1080p';
      mediaId?: string;
    }) => {
      if (!user) return;
      const id = makeSafeId('dl');
      try {
        await setDoc(doc(db, 'downloads', id), {
          ownerId: user.uid,
          title: input.title.slice(0, 180),
          module: input.module,
          format: input.format.slice(0, 32),
          aspectRatio: input.aspectRatio,
          quality: input.quality,
          ...(input.mediaId ? { mediaId: input.mediaId.slice(0, 128) } : {}),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `downloads/${id}`);
      }
    },
    [user]
  );

  return (
    <FirebaseContext.Provider
      value={{
        user,
        isAuthReady,
        account,
        authError,
        projects,
        characters,
        storyProjects,
        renderJobs,
        downloads,
        signInWithGoogle,
        signOutUser,
        updateUserPreferences,
        saveStudioProject,
        deleteStudioProject,
        saveCharacter,
        updateCharacter,
        deleteCharacter,
        createStoryWithEpisodes,
        loadStoryEpisodes,
        updateStoryEpisode,
        createRenderJob,
        updateRenderJob,
        logDownloadRecord,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
