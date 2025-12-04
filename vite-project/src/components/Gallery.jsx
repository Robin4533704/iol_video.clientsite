// src/components/Gallery.jsx
import React, { useEffect, useState } from 'react';
import useAxios from '../hook/useAxios';

const Gallery = () => {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  const axiosHook = useAxios();

  useEffect(() => {
    const fetchGroups = async () => {
      try {
        const res = await axiosHook.get('/api/gallery/groups');
        setGroups(res.data.data || []); // fallback empty array
      } catch (err) {
        console.error('Failed to fetch gallery groups:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchGroups();
  }, []);

  if (loading) return <p className="text-gray-400">Loading gallery...</p>;

  if (!groups.length) return <p className="text-gray-400">No gallery items found.</p>;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {groups.map(group => (
        <div key={group.id} className="bg-gray-800 rounded-lg overflow-hidden shadow-lg">
          <img
            src={`/uploads/${group.files?.[0]?.filePath || ''}`}
            alt={`Group ${group.timestamp}`}
            className="w-full h-48 object-cover bg-gray-700"
          />
          <div className="p-4">
            <h2 className="text-white font-medium">Timestamp: {group.timestamp}</h2>
            <p className="text-gray-400 text-sm">Files: {group.files?.length || 0}</p>
            <div className="flex gap-2 mt-2 flex-wrap">
              {(group.files || []).map(file => (
                <a
                  key={file.zoom}
                  href={`/uploads/${file.filePath}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 text-xs hover:underline"
                >
                  {file.zoom} ({file.type})
                </a>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default Gallery;
