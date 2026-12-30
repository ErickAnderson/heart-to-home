-- Give pre-upgrade image drafts the same private review and retry behavior.
-- Published recipes and manually attached keepsakes retain their visibility.
update public.recipe_attachments a set private_source=true
from public.recipes r
where r.id=a.recipe_id and r.status='draft' and r.import_text like '[Image review required]%'
 and a.id=(select first_upload.id from public.recipe_attachments first_upload
           where first_upload.recipe_id=r.id order by first_upload.created_at,first_upload.id limit 1);
