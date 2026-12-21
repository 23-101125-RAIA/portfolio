import { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { sbImg } from '../../utils/supabaseImage';

const MAX_ATTEMPTS = 4;
const RETRY_MS = 900;

const useGalleryItems = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    const load = async (attempt = 1) => {
      const { data, error: queryError } = await supabase
        .from('gallery')
        .select('gallery_id, display_order, title, category, subtitle:category, description, image_url')
        .order('display_order', { ascending: true });

      if (cancelled) return;

      if (queryError && attempt < MAX_ATTEMPTS) {
        timer = setTimeout(() => load(attempt + 1), RETRY_MS * attempt);
        return;
      }

      if (queryError) {
        console.error('Gallery fetch failed:', queryError.message);
        setError(queryError);
      } else {
        setItems((data ?? []).map((it) => ({ ...it, image_url: sbImg(it.image_url, 1200) })));
      }
      setLoading(false);
    };

    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return { items, loading, error };
};

export default useGalleryItems;