import { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { sbImg } from '../../utils/supabaseImage';

const useGalleryItems = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const { data, error: queryError } = await supabase
        .from('gallery')
        .select('gallery_id, display_order, title, category, subtitle:category, description, image_url')
        .order('display_order', { ascending: true });

      if (cancelled) return;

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
    };
  }, []);

  return { items, loading, error };
};

export default useGalleryItems;