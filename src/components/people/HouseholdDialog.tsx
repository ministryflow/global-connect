import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Home, Plus, Trash2, X, Users, UserPlus, UserMinus } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useQueryClient, useQuery } from '@tanstack/react-query';

interface HouseholdDialogProps {
  personId: string;
  currentHouseholdId: string | null;
  households: any[] | undefined;
  householdData: any;
  onHouseholdChange: (householdId: string) => void;
}

export const HouseholdDialog = ({ personId, currentHouseholdId, households, householdData, onHouseholdChange }: HouseholdDialogProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newHouseholdName, setNewHouseholdName] = useState('');
  const [selectedHouseholdId, setSelectedHouseholdId] = useState(currentHouseholdId || '');
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('assign');

  // Fetch all people not in this household
  const { data: availablePeople } = useQuery({
    queryKey: ['available-people', currentHouseholdId],
    queryFn: async () => {
      const query = supabase
        .from('people')
        .select('id, first_name, last_name, is_child, email, phone')
        .order('first_name');
      
      if (currentHouseholdId) {
        query.neq('household_id', currentHouseholdId).or('household_id.is.null');
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: isOpen,
  });

  const handleCreateHousehold = async () => {
    if (!newHouseholdName.trim()) {
      toast.error('Please enter a household name');
      return;
    }

    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from('households')
        .insert([{ name: newHouseholdName.trim() }])
        .select()
        .single();

      if (error) throw error;

      setSelectedHouseholdId(data.id);
      setNewHouseholdName('');
      setIsCreating(false);
      queryClient.invalidateQueries({ queryKey: ['households'] });
      toast.success('Household created successfully');
    } catch (error: any) {
      toast.error('Failed to create household: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('people')
        .update({ household_id: selectedHouseholdId || null })
        .eq('id', personId);

      if (error) throw error;

      onHouseholdChange(selectedHouseholdId);
      queryClient.invalidateQueries({ queryKey: ['person', personId] });
      queryClient.invalidateQueries({ queryKey: ['person-household'] });
      toast.success('Household updated successfully');
      setIsOpen(false);
    } catch (error: any) {
      toast.error('Failed to update household: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveFromHousehold = async () => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('people')
        .update({ household_id: null })
        .eq('id', personId);

      if (error) throw error;

      setSelectedHouseholdId('');
      onHouseholdChange('');
      queryClient.invalidateQueries({ queryKey: ['person', personId] });
      queryClient.invalidateQueries({ queryKey: ['person-household'] });
      toast.success('Removed from household');
      setIsOpen(false);
    } catch (error: any) {
      toast.error('Failed to remove from household: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddToHousehold = async (personIdToAdd: string) => {
    if (!currentHouseholdId) return;
    
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('people')
        .update({ household_id: currentHouseholdId })
        .eq('id', personIdToAdd);

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ['person-household'] });
      queryClient.invalidateQueries({ queryKey: ['available-people'] });
      toast.success('Person added to household');
    } catch (error: any) {
      toast.error('Failed to add person: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveMember = async (personIdToRemove: string) => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('people')
        .update({ household_id: null })
        .eq('id', personIdToRemove);

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ['person-household'] });
      queryClient.invalidateQueries({ queryKey: ['available-people'] });
      toast.success('Person removed from household');
    } catch (error: any) {
      toast.error('Failed to remove person: ' + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full gap-2">
          <Home className="h-4 w-4" />
          {currentHouseholdId ? 'Manage Household' : 'Add to Household'}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Manage Household</DialogTitle>
          <DialogDescription>
            Assign this person to a household, create a new one, or manage household members
          </DialogDescription>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="assign">
              <Home className="h-4 w-4 mr-2" />
              Assign Household
            </TabsTrigger>
            <TabsTrigger value="manage" disabled={!currentHouseholdId}>
              <Users className="h-4 w-4 mr-2" />
              Manage Members
            </TabsTrigger>
          </TabsList>

          <TabsContent value="assign" className="space-y-4 py-4">
            {!isCreating ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="household">Select Household</Label>
                  <Select value={selectedHouseholdId} onValueChange={setSelectedHouseholdId}>
                    <SelectTrigger id="household">
                      <SelectValue placeholder="Select a household" />
                    </SelectTrigger>
                    <SelectContent>
                      {households?.map((household) => (
                        <SelectItem key={household.id} value={household.id}>
                          {household.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full gap-2"
                  onClick={() => setIsCreating(true)}
                >
                  <Plus className="h-4 w-4" />
                  Create New Household
                </Button>
              </>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="new-household">New Household Name</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsCreating(false);
                      setNewHouseholdName('');
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <Input
                  id="new-household"
                  value={newHouseholdName}
                  onChange={(e) => setNewHouseholdName(e.target.value)}
                  placeholder="Enter household name"
                />
                <Button
                  onClick={handleCreateHousehold}
                  disabled={isSaving || !newHouseholdName.trim()}
                  className="w-full"
                >
                  Create Household
                </Button>
              </div>
            )}

            <div className="flex gap-2 pt-4">
              {currentHouseholdId && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleRemoveFromHousehold}
                  disabled={isSaving}
                  className="flex-1"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Remove
                </Button>
              )}
              <Button
                onClick={handleSave}
                disabled={isSaving || !selectedHouseholdId}
                className="flex-1"
              >
                Save
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="manage" className="space-y-4 py-4">
            {householdData && (
              <>
                <div className="space-y-2">
                  <Label className="text-base font-semibold">Current Members</Label>
                  <ScrollArea className="h-48 rounded-md border p-2">
                    <div className="space-y-2">
                      {householdData.people?.map((member: any) => (
                        <div key={member.id} className="flex items-center justify-between rounded-lg border p-3 hover:bg-accent transition-colors">
                          <div 
                            className="flex-1 cursor-pointer"
                            onClick={() => {
                              setIsOpen(false);
                              navigate(`/people/${member.id}/edit`);
                            }}
                          >
                            <div className="font-medium text-sm">
                              {member.first_name} {member.last_name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {member.is_child ? 'Child' : 'Adult'}
                              {member.email && ` • ${member.email}`}
                            </div>
                          </div>
                          {member.id !== personId && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveMember(member.id);
                              }}
                              disabled={isSaving}
                            >
                              <UserMinus className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>

                <div className="space-y-2">
                  <Label className="text-base font-semibold">Add People to Household</Label>
                  <ScrollArea className="h-48 rounded-md border p-2">
                    <div className="space-y-2">
                      {availablePeople && availablePeople.length > 0 ? (
                        availablePeople.map((person: any) => (
                          <div key={person.id} className="flex items-center justify-between rounded-lg border p-3 hover:bg-accent transition-colors">
                            <div 
                              className="flex-1 cursor-pointer"
                              onClick={() => {
                                setIsOpen(false);
                                navigate(`/people/${person.id}/edit`);
                              }}
                            >
                              <div className="font-medium text-sm">
                                {person.first_name} {person.last_name}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {person.is_child ? 'Child' : 'Adult'}
                                {person.email && ` • ${person.email}`}
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddToHousehold(person.id);
                              }}
                              disabled={isSaving}
                            >
                              <UserPlus className="h-4 w-4 text-primary" />
                            </Button>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          No available people to add
                        </p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
